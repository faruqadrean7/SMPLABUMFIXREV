use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::{FromRow, Row};
use uuid::Uuid;

use crate::{
    auth::{require_role, AuthSession},
    http::AppState,
};

#[derive(Debug, Serialize)]
pub struct ExamError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Debug, Deserialize)]
pub struct CreateExamRequest {
    pub title: String,
    pub exam_type: String,
    pub subject_external_id: Uuid,
    pub grade_period_external_id: Option<Uuid>,
    pub duration_min: i32,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub passing_grade: Option<f64>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct ExamRow {
    pub id: Uuid,
    pub title: String,
    pub exam_type: String,
    pub subject_external_id: Uuid,
    pub duration_min: i32,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub status: String,
    pub current_version: i32,
}

#[derive(Debug, Deserialize)]
pub struct AddQuestionRequest {
    pub question_id: Uuid,
    pub package_key: Option<String>,
    pub order_no: Option<i32>,
    pub weight_override: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct ParticipantsRequest {
    pub student_external_ids: Vec<Uuid>,
    pub class_external_id: Option<Uuid>,
    pub room_id: Option<Uuid>,
    pub package_key: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RoomRequest {
    pub room_name: String,
    pub session_no: i32,
    pub capacity: i32,
}

#[derive(Debug, Serialize, FromRow)]
pub struct RoomRow {
    pub id: Uuid,
    pub room_name: String,
    pub session_no: i32,
    pub capacity: i32,
    pub status: String,
}

#[derive(Debug, Serialize)]
pub struct ReadinessResponse {
    pub exam_id: Uuid,
    pub ready: bool,
    pub blockers: Vec<&'static str>,
    pub metrics: ReadinessMetrics,
}

#[derive(Debug, Serialize)]
pub struct ReadinessMetrics {
    pub question_count: i64,
    pub weight_total: f64,
    pub participant_count: i64,
    pub room_count: i64,
}

pub async fn list_exams(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query_as::<_, ExamRow>(
        "SELECT id, title, exam_type, subject_external_id, duration_min, start_at, end_at, status, current_version FROM cbt_exams WHERE school_id = $1 ORDER BY start_at DESC LIMIT 100",
    )
    .bind(session.school_id)
    .fetch_all(pool)
    .await;
    match rows {
        Ok(data) => Json(serde_json::json!({ "data": data })).into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn create_exam(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Json(payload): Json<CreateExamRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !valid_exam_type(&payload.exam_type)
        || payload.title.trim().is_empty()
        || payload.title.len() > 180
        || !(1..=600).contains(&payload.duration_min)
        || payload.end_at <= payload.start_at
    {
        return exam_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "EXAM_INVALID",
            "Data ujian belum valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let exam_id = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_exams (school_id, created_by, title, exam_type, subject_external_id, grade_period_external_id, duration_min, start_at, end_at, passing_grade, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'draft') RETURNING id",
    )
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(payload.title.trim())
    .bind(payload.exam_type)
    .bind(payload.subject_external_id)
    .bind(payload.grade_period_external_id)
    .bind(payload.duration_min)
    .bind(payload.start_at)
    .bind(payload.end_at)
    .bind(payload.passing_grade)
    .fetch_one(&mut *tx)
    .await;
    let Ok(exam_id) = exam_id else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let version = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_exam_versions (exam_id, version, settings_json) VALUES ($1, 1, '{}'::jsonb) RETURNING id",
    )
    .bind(exam_id)
    .fetch_one(&mut *tx)
    .await;
    if version.is_err() || tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    (
        StatusCode::CREATED,
        Json(serde_json::json!({ "data": { "id": exam_id, "version": 1, "status": "draft" } })),
    )
        .into_response()
}

pub async fn add_question(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
    Json(payload): Json<AddQuestionRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let package_key = payload.package_key.unwrap_or_else(|| "A".to_owned());
    let result = sqlx::query(
        "INSERT INTO cbt_exam_questions (exam_version_id, question_version_id, package_key, order_no, weight_override) SELECT v.id, q.current_version_id, $1, COALESCE($2, (SELECT COALESCE(MAX(order_no), 0) + 1 FROM cbt_exam_questions WHERE exam_version_id = v.id AND package_key = $1)), $3 FROM cbt_exam_versions v JOIN cbt_exams e ON e.id = v.exam_id JOIN cbt_questions q ON q.id = $4 JOIN cbt_question_banks b ON b.id = q.bank_id WHERE e.id = $5 AND e.school_id = $6 AND q.status = 'finalized' AND v.version = e.current_version",
    )
    .bind(package_key)
    .bind(payload.order_no)
    .bind(payload.weight_override)
    .bind(payload.question_id)
    .bind(exam_id)
    .bind(session.school_id)
    .execute(pool)
    .await;
    match result {
        Ok(result) if result.rows_affected() == 1 => StatusCode::CREATED.into_response(),
        Ok(_) => exam_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "QUESTION_NOT_FINAL",
            "Butir tidak final atau ujian tidak ditemukan.",
        ),
        Err(_) => StatusCode::CONFLICT.into_response(),
    }
}

pub async fn add_participants(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
    Json(payload): Json<ParticipantsRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.student_external_ids.is_empty() || payload.student_external_ids.len() > 5000 {
        return exam_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "PARTICIPANTS_INVALID",
            "Daftar peserta tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let version_id = sqlx::query_scalar::<_, Uuid>("SELECT v.id FROM cbt_exam_versions v JOIN cbt_exams e ON e.id = v.exam_id WHERE e.id = $1 AND e.school_id = $2 AND v.version = e.current_version")
        .bind(exam_id)
        .bind(session.school_id)
        .fetch_optional(&mut *tx)
        .await;
    let Ok(Some(version_id)) = version_id else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let package_key = payload.package_key.unwrap_or_else(|| "A".to_owned());
    let mut inserted = 0usize;
    for student_id in payload.student_external_ids {
        let result = sqlx::query("INSERT INTO cbt_exam_participants (exam_id, exam_version_id, student_external_id, class_external_id, room_id, package_key) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (exam_id, student_external_id) DO UPDATE SET room_id = EXCLUDED.room_id, class_external_id = EXCLUDED.class_external_id, package_key = EXCLUDED.package_key")
            .bind(exam_id)
            .bind(version_id)
            .bind(student_id)
            .bind(payload.class_external_id)
            .bind(payload.room_id)
            .bind(&package_key)
            .execute(&mut *tx)
            .await;
        if result.is_ok() {
            inserted += 1;
        }
    }
    if tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "exam_id": exam_id, "upserted": inserted } }))
        .into_response()
}

pub async fn add_room(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
    Json(payload): Json<RoomRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.room_name.trim().is_empty() || payload.session_no < 1 || payload.capacity < 1 {
        return exam_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "ROOM_INVALID",
            "Data ruang tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let room_external_id = Uuid::new_v4();
    let row = sqlx::query_as::<_, RoomRow>(
        "INSERT INTO cbt_exam_rooms (exam_id, room_external_id, room_name, session_no, capacity, status) SELECT $1, $2, $3, $4, $5, 'prepared' WHERE EXISTS (SELECT 1 FROM cbt_exams WHERE id = $1 AND school_id = $6) RETURNING id, room_name, session_no, capacity, status",
    )
    .bind(exam_id)
    .bind(room_external_id)
    .bind(payload.room_name.trim())
    .bind(payload.session_no)
    .bind(payload.capacity)
    .bind(session.school_id)
    .fetch_optional(pool)
    .await;
    match row {
        Ok(Some(data)) => (
            StatusCode::CREATED,
            Json(serde_json::json!({ "data": data })),
        )
            .into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::CONFLICT.into_response(),
    }
}

pub async fn issue_token(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path((exam_id, room_id)): Path<(Uuid, Uuid)>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin", "proctor"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let token_bytes = Uuid::new_v4();
    let token_number = u32::from_le_bytes([
        token_bytes.as_bytes()[0],
        token_bytes.as_bytes()[1],
        token_bytes.as_bytes()[2],
        token_bytes.as_bytes()[3],
    ]);
    let raw_token = format!("{:06}", token_number % 1_000_000);
    let token_hash = hash_token(&raw_token);
    let result = sqlx::query("INSERT INTO cbt_exam_room_tokens (exam_room_id, token_hash, expires_at, issued_by) SELECT id, $1, LEAST(e.end_at, now() + interval '15 minutes'), $2 FROM cbt_exam_rooms r JOIN cbt_exams e ON e.id = r.exam_id WHERE r.id = $3 AND r.exam_id = $4 AND e.school_id = $5 AND r.status = 'prepared'")
        .bind(token_hash)
        .bind(session.user_external_id)
        .bind(room_id)
        .bind(exam_id)
        .bind(session.school_id)
        .execute(pool)
        .await;
    match result {
        Ok(result) if result.rows_affected() == 1 => Json(serde_json::json!({ "data": { "room_id": room_id, "token": raw_token, "expires_in_minutes": 15 } })).into_response(),
        Ok(_) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::CONFLICT.into_response(),
    }
}

pub async fn readiness(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let counts = sqlx::query("SELECT e.start_at, e.end_at, COUNT(DISTINCT eq.id) AS question_count, COALESCE(SUM(COALESCE(eq.weight_override, qv.weight)), 0)::double precision AS weight_total, (SELECT COUNT(*) FROM cbt_exam_participants p WHERE p.exam_id = e.id) AS participant_count, (SELECT COUNT(*) FROM cbt_exam_rooms r WHERE r.exam_id = e.id) AS room_count FROM cbt_exams e LEFT JOIN cbt_exam_versions ev ON ev.exam_id = e.id AND ev.version = e.current_version LEFT JOIN cbt_exam_questions eq ON eq.exam_version_id = ev.id LEFT JOIN cbt_question_versions qv ON qv.id = eq.question_version_id WHERE e.id = $1 AND e.school_id = $2 GROUP BY e.id")
        .bind(exam_id)
        .bind(session.school_id)
        .fetch_optional(pool)
        .await;
    let Ok(Some(row)) = counts else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let question_count: i64 = row.try_get("question_count").unwrap_or(0);
    let weight_total: f64 = row.try_get::<f64, _>("weight_total").unwrap_or(0.0);
    let participant_count: i64 = row.try_get("participant_count").unwrap_or(0);
    let room_count: i64 = row.try_get("room_count").unwrap_or(0);
    let mut blockers = Vec::new();
    if question_count == 0 {
        blockers.push("questions_missing");
    }
    if (weight_total - 100.0).abs() > 0.01 {
        blockers.push("weights_not_100");
    }
    if participant_count == 0 {
        blockers.push("participants_missing");
    }
    if room_count == 0 {
        blockers.push("rooms_missing");
    }
    let response = ReadinessResponse {
        exam_id,
        ready: blockers.is_empty(),
        blockers,
        metrics: ReadinessMetrics {
            question_count,
            weight_total,
            participant_count,
            room_count,
        },
    };
    Json(serde_json::json!({ "data": response })).into_response()
}

pub async fn publish(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["committee", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let readiness = sqlx::query("SELECT COUNT(DISTINCT eq.id) AS question_count, COALESCE(SUM(COALESCE(eq.weight_override, qv.weight)), 0)::double precision AS weight_total, (SELECT COUNT(*) FROM cbt_exam_participants p WHERE p.exam_id = e.id) AS participant_count, (SELECT COUNT(*) FROM cbt_exam_rooms r WHERE r.exam_id = e.id) AS room_count FROM cbt_exams e LEFT JOIN cbt_exam_versions ev ON ev.exam_id = e.id AND ev.version = e.current_version LEFT JOIN cbt_exam_questions eq ON eq.exam_version_id = ev.id LEFT JOIN cbt_question_versions qv ON qv.id = eq.question_version_id WHERE e.id = $1 AND e.school_id = $2 GROUP BY e.id")
        .bind(exam_id)
        .bind(session.school_id)
        .fetch_optional(pool)
        .await;
    let Ok(Some(row)) = readiness else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let question_count: i64 = row.try_get("question_count").unwrap_or(0);
    let weight_total: f64 = row.try_get::<f64, _>("weight_total").unwrap_or(0.0);
    let participant_count: i64 = row.try_get("participant_count").unwrap_or(0);
    let room_count: i64 = row.try_get("room_count").unwrap_or(0);
    if question_count == 0
        || (weight_total - 100.0).abs() > 0.01
        || participant_count == 0
        || room_count == 0
    {
        return exam_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "EXAM_NOT_READY",
            "Ujian belum memenuhi checklist publish.",
        );
    }
    let result = sqlx::query("UPDATE cbt_exams SET status = 'published', updated_at = now() WHERE id = $1 AND school_id = $2 AND status IN ('draft', 'validated')")
        .bind(exam_id)
        .bind(session.school_id)
        .execute(pool)
        .await;
    match result {
        Ok(result) if result.rows_affected() == 1 => {
            Json(serde_json::json!({ "data": { "id": exam_id, "status": "published" } }))
                .into_response()
        }
        Ok(_) => StatusCode::CONFLICT.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

fn valid_exam_type(value: &str) -> bool {
    matches!(
        value,
        "daily" | "midterm" | "final" | "tryout" | "assessment"
    )
}

fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn exam_error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
) -> axum::response::Response {
    (status, Json(ExamError { code, message })).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn be_cbt_05_exam_type_validation_and_token_hash() {
        assert!(valid_exam_type("final"));
        assert!(!valid_exam_type("unknown"));
        assert_eq!(hash_token("123456"), hash_token("123456"));
        assert_ne!(hash_token("123456"), "123456");
    }
}
