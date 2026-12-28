use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use sqlx::{FromRow, Row};
use uuid::Uuid;

use crate::{
    auth::{require_role, AuthSession},
    http::AppState,
};

#[derive(Debug, Serialize)]
pub struct SessionError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Debug, Serialize, FromRow)]
struct EligibleExam {
    exam_id: Uuid,
    title: String,
    subject_external_id: Uuid,
    duration_min: i32,
    start_at: DateTime<Utc>,
    end_at: DateTime<Utc>,
    exam_status: String,
    session_id: Option<Uuid>,
    session_status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct StartRequest {
    pub room_token: String,
    pub device_id: String,
}

#[derive(Debug, Deserialize)]
pub struct AnswerRequest {
    pub operation_id: Uuid,
    pub base_revision: i32,
    pub answer: Option<Value>,
    pub is_flagged: bool,
}

#[derive(Debug, Serialize, FromRow)]
struct SessionRow {
    id: Uuid,
    exam_id: Uuid,
    status: String,
    started_at: DateTime<Utc>,
    deadline_at: DateTime<Utc>,
    submitted_at: Option<DateTime<Utc>>,
    version: i32,
}

#[derive(Debug, Serialize)]
struct QuestionItem {
    question_id: Uuid,
    order_no: i32,
    question_type: String,
    body: Value,
    options: Value,
    answer: Option<Value>,
    is_flagged: bool,
    server_revision: i32,
}

#[derive(Debug, Serialize, FromRow)]
struct ReceiptRow {
    receipt_code: String,
    submitted_at: DateTime<Utc>,
    answer_count: i32,
    completion_mode: String,
}

pub async fn eligible(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query_as::<_, EligibleExam>(
        "SELECT e.id AS exam_id, e.title, e.subject_external_id, e.duration_min, e.start_at, e.end_at, e.status AS exam_status, s.id AS session_id, s.status AS session_status FROM cbt_exam_participants p JOIN cbt_exams e ON e.id = p.exam_id LEFT JOIN cbt_exam_sessions s ON s.participant_id = p.id WHERE p.student_external_id = $1 AND e.school_id = $2 AND e.status IN ('published', 'running', 'closed') ORDER BY e.start_at DESC LIMIT 50",
    )
    .bind(session.user_external_id)
    .bind(session.school_id)
    .fetch_all(pool)
    .await;
    match rows {
        Ok(data) => Json(serde_json::json!({ "data": data })).into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn start(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
    Json(payload): Json<StartRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.room_token.len() != 6
        || !payload.room_token.chars().all(|char| char.is_ascii_digit())
        || payload.device_id.trim().is_empty()
        || payload.device_id.len() > 180
    {
        return session_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "START_INVALID",
            "Token atau perangkat tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let participant = sqlx::query("SELECT p.id AS participant_id, p.room_id, p.exam_version_id, e.duration_min, e.start_at, e.end_at, e.status, r.status AS room_status FROM cbt_exam_participants p JOIN cbt_exams e ON e.id = p.exam_id LEFT JOIN cbt_exam_rooms r ON r.id = p.room_id WHERE p.exam_id = $1 AND p.student_external_id = $2 AND e.school_id = $3")
        .bind(exam_id)
        .bind(session.user_external_id)
        .bind(session.school_id)
        .fetch_optional(pool)
        .await;
    let Ok(Some(participant)) = participant else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let now = Utc::now();
    let status: String = participant.try_get("status").unwrap_or_default();
    let start_at: DateTime<Utc> = participant.try_get("start_at").unwrap_or(now);
    let end_at: DateTime<Utc> = participant.try_get("end_at").unwrap_or(now);
    if !matches!(status.as_str(), "published" | "running") || now < start_at || now > end_at {
        return session_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "EXAM_WINDOW_CLOSED",
            "Ujian belum atau sudah tidak dapat dimulai.",
        );
    }
    let room_id: Option<Uuid> = participant.try_get("room_id").ok();
    if let Some(room_id) = room_id {
        let token_valid = sqlx::query_scalar::<_, bool>("SELECT EXISTS (SELECT 1 FROM cbt_exam_room_tokens WHERE exam_room_id = $1 AND token_hash = $2 AND revoked_at IS NULL AND expires_at > now())")
            .bind(room_id)
            .bind(hash_token(&payload.room_token))
            .fetch_one(pool)
            .await;
        if !matches!(token_valid, Ok(true)) {
            return session_error(
                StatusCode::UNAUTHORIZED,
                "TOKEN_INVALID",
                "Token ruang tidak valid atau sudah kedaluwarsa.",
            );
        }
    }
    let participant_id: Uuid = participant.try_get("participant_id").unwrap_or_default();
    let existing = sqlx::query_as::<_, SessionRow>("SELECT id, exam_id, status, started_at, deadline_at, submitted_at, version FROM cbt_exam_sessions WHERE participant_id = $1")
        .bind(participant_id)
        .fetch_optional(pool)
        .await;
    let existing_status = match &existing {
        Ok(Some(row)) => Some(row.status.as_str()),
        Ok(None) => None,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    if let Ok(Some(existing)) = &existing {
        if matches!(existing.status.as_str(), "active" | "locked") {
            return Json(serde_json::json!({ "data": session_payload(existing) })).into_response();
        }
        if existing.status != "pending" {
            return session_error(
                StatusCode::CONFLICT,
                "SESSION_ALREADY_FINISHED",
                "Percobaan ujian sudah selesai.",
            );
        }
    }
    // ERP-03: Kunci akses per sekolah memblokir pembukaan sesi ujian baru,
    // sementara sesi yang sudah aktif tetap dapat dilanjutkan agar tidak ada jawaban hilang.
    let school_locked = sqlx::query_scalar::<_, bool>(
        "SELECT COALESCE((SELECT is_locked FROM cbt_school_access_locks WHERE school_id = $1), false)",
    )
    .bind(session.school_id)
    .fetch_one(pool)
    .await;
    match school_locked {
        Ok(is_locked) if is_school_lock_blocked(is_locked, existing_status) => {
            return session_error(
                StatusCode::LOCKED,
                "CBT_SCHOOL_LOCKED",
                "Akses CBT sekolah sedang dikunci oleh administrator.",
            );
        }
        Ok(_) => {}
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
    let started_at = now;
    let duration_min: i32 = participant.try_get("duration_min").unwrap_or(0);
    let deadline_at = std::cmp::min(
        started_at + Duration::minutes(i64::from(duration_min)),
        end_at,
    );
    let seed = Uuid::new_v4().to_string();
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let session_id = sqlx::query_scalar::<_, Uuid>("INSERT INTO cbt_exam_sessions (participant_id, exam_id, exam_version_id, status, started_at, deadline_at, seed, device_id) VALUES ($1, $2, $3, 'active', $4, $5, $6, $7) RETURNING id")
        .bind(participant_id)
        .bind(exam_id)
        .bind(participant.try_get::<Uuid, _>("exam_version_id").unwrap_or_default())
        .bind(started_at)
        .bind(deadline_at)
        .bind(seed)
        .bind(payload.device_id.trim())
        .fetch_one(&mut *tx)
        .await;
    let Ok(session_id) = session_id else {
        return StatusCode::CONFLICT.into_response();
    };
    let orders = sqlx::query("INSERT INTO cbt_exam_question_orders (session_id, question_version_id, order_no, package_key) SELECT $1, eq.question_version_id, eq.order_no, eq.package_key FROM cbt_exam_questions eq WHERE eq.exam_version_id = $2 ORDER BY eq.package_key, eq.order_no")
        .bind(session_id)
        .bind(participant.try_get::<Uuid, _>("exam_version_id").unwrap_or_default())
        .execute(&mut *tx)
        .await;
    if orders.is_err() || tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "id": session_id, "exam_id": exam_id, "status": "active", "started_at": started_at, "deadline_at": deadline_at, "version": 1 } })).into_response()
}

pub async fn get_session(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let row = sqlx::query_as::<_, SessionRow>("SELECT s.id, s.exam_id, s.status, s.started_at, s.deadline_at, s.submitted_at, s.version FROM cbt_exam_sessions s JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE s.id = $1 AND p.student_external_id = $2")
        .bind(session_id)
        .bind(session.user_external_id)
        .fetch_optional(pool)
        .await;
    match row {
        Ok(Some(row)) => Json(serde_json::json!({ "data": session_payload(&row) })).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn questions(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query("SELECT qo.order_no, qo.question_version_id AS question_id, q.question_type, qv.body_json, COALESCE(jsonb_agg(jsonb_build_object('option_key', o.option_key, 'body', o.body_json) ORDER BY o.sort_order) FILTER (WHERE o.id IS NOT NULL), '[]'::jsonb) AS options, a.answer_json, COALESCE(a.is_flagged, false) AS is_flagged, COALESCE(a.server_revision, 0) AS server_revision FROM cbt_exam_question_orders qo JOIN cbt_exam_sessions s ON s.id = qo.session_id JOIN cbt_exam_participants p ON p.id = s.participant_id JOIN cbt_question_versions qv ON qv.id = qo.question_version_id JOIN cbt_questions q ON q.id = qv.question_id LEFT JOIN cbt_question_options o ON o.question_version_id = qv.id LEFT JOIN cbt_exam_answers a ON a.session_id = s.id AND a.question_version_id = qv.id WHERE qo.session_id = $1 AND p.student_external_id = $2 GROUP BY qo.order_no, qo.question_version_id, q.question_type, qv.body_json, a.answer_json, a.is_flagged, a.server_revision ORDER BY qo.order_no")
        .bind(session_id)
        .bind(session.user_external_id)
        .fetch_all(pool)
        .await;
    match rows {
        Ok(rows) => {
            let data = rows
                .into_iter()
                .map(|row| QuestionItem {
                    question_id: row.try_get("question_id").unwrap_or_default(),
                    order_no: row.try_get("order_no").unwrap_or_default(),
                    question_type: row.try_get("question_type").unwrap_or_default(),
                    body: row.try_get("body_json").unwrap_or(Value::Null),
                    options: row.try_get("options").unwrap_or(Value::Array(Vec::new())),
                    answer: row.try_get("answer_json").ok(),
                    is_flagged: row.try_get("is_flagged").unwrap_or(false),
                    server_revision: row.try_get("server_revision").unwrap_or(0),
                })
                .collect::<Vec<_>>();
            Json(serde_json::json!({ "data": data })).into_response()
        }
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn save_answer(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path((session_id, question_id)): Path<(Uuid, Uuid)>,
    Json(payload): Json<AnswerRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let session_state = sqlx::query("SELECT s.status, s.deadline_at FROM cbt_exam_sessions s JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE s.id = $1 AND p.student_external_id = $2 FOR UPDATE")
        .bind(session_id)
        .bind(session.user_external_id)
        .fetch_optional(&mut *tx)
        .await;
    let Ok(Some(session_state)) = session_state else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let status: String = session_state.try_get("status").unwrap_or_default();
    let deadline: DateTime<Utc> = session_state
        .try_get("deadline_at")
        .unwrap_or_else(|_| Utc::now());
    if !matches!(status.as_str(), "active" | "locked") || Utc::now() > deadline {
        return session_error(
            StatusCode::CONFLICT,
            "SESSION_NOT_WRITABLE",
            "Sesi tidak menerima jawaban baru.",
        );
    }
    let duplicate = sqlx::query_scalar::<_, String>(
        "SELECT result FROM cbt_exam_answer_events WHERE operation_id = $1",
    )
    .bind(payload.operation_id)
    .fetch_optional(&mut *tx)
    .await;
    if let Ok(Some(result)) = duplicate {
        let _ = tx.rollback().await;
        return Json(
            serde_json::json!({ "data": { "accepted": result == "accepted", "duplicate": true } }),
        )
        .into_response();
    }
    let current = sqlx::query_scalar::<_, i32>("SELECT COALESCE(server_revision, 0) FROM cbt_exam_answers WHERE session_id = $1 AND question_version_id = $2")
        .bind(session_id)
        .bind(question_id)
        .fetch_optional(&mut *tx)
        .await;
    let current_revision = current.ok().flatten().unwrap_or(0);
    if current_revision != payload.base_revision {
        let _ = sqlx::query("INSERT INTO cbt_exam_answer_events (session_id, question_version_id, operation_id, base_revision, payload_hash, result) VALUES ($1, $2, $3, $4, $5, 'conflict')")
            .bind(session_id).bind(question_id).bind(payload.operation_id).bind(payload.base_revision).bind(hash_json(&payload.answer)).execute(&mut *tx).await;
        let _ = tx.commit().await;
        return session_error(
            StatusCode::CONFLICT,
            "SESSION_REVISION_CONFLICT",
            "Jawaban sudah berubah di perangkat lain.",
        );
    }
    let next_revision = current_revision + 1;
    let answer_hash = hash_json(&payload.answer);
    let answer = sqlx::query("INSERT INTO cbt_exam_answers (session_id, question_version_id, answer_json, is_flagged, client_revision, server_revision, answered_at) SELECT $1, qo.question_version_id, $3, $4, $5, $6, now() FROM cbt_exam_question_orders qo WHERE qo.session_id = $1 AND qo.question_version_id = $2 ON CONFLICT (session_id, question_version_id) DO UPDATE SET answer_json = EXCLUDED.answer_json, is_flagged = EXCLUDED.is_flagged, client_revision = EXCLUDED.client_revision, server_revision = EXCLUDED.server_revision, answered_at = now(), accepted_at = now()")
        .bind(session_id).bind(question_id).bind(payload.answer.clone()).bind(payload.is_flagged).bind(payload.base_revision + 1).bind(next_revision).execute(&mut *tx).await;
    if answer.is_err() {
        return StatusCode::UNPROCESSABLE_ENTITY.into_response();
    }
    if sqlx::query("INSERT INTO cbt_exam_answer_events (session_id, question_version_id, operation_id, base_revision, payload_hash, result) VALUES ($1, $2, $3, $4, $5, 'accepted')")
        .bind(session_id).bind(question_id).bind(payload.operation_id).bind(payload.base_revision).bind(answer_hash).execute(&mut *tx).await.is_err() || tx.commit().await.is_err()
    {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "question_id": question_id, "accepted": true, "server_revision": next_revision, "accepted_at": Utc::now() } })).into_response()
}

pub async fn heartbeat(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let result = sqlx::query("UPDATE cbt_exam_sessions s SET last_heartbeat_at = now() FROM cbt_exam_participants p WHERE p.id = s.participant_id AND s.id = $1 AND p.student_external_id = $2 AND s.status IN ('active', 'locked')")
        .bind(session_id).bind(session.user_external_id).execute(pool).await;
    match result {
        Ok(result) if result.rows_affected() == 1 => {
            let room = sqlx::query("SELECT p.room_id, (SELECT COUNT(*) FROM cbt_exam_question_orders qo WHERE qo.session_id = $1) AS total, (SELECT COUNT(*) FROM cbt_exam_answers a WHERE a.session_id = $1 AND a.answer_json IS NOT NULL) AS answered FROM cbt_exam_participants p WHERE p.id = (SELECT participant_id FROM cbt_exam_sessions WHERE id = $1)")
                .bind(session_id)
                .fetch_optional(pool)
                .await;
            if let Ok(Some(room)) = room {
                if let Ok(Some(room_id)) = room.try_get::<Option<Uuid>, _>("room_id") {
                    let total: i64 = room.try_get("total").unwrap_or(0);
                    let answered: i64 = room.try_get("answered").unwrap_or(0);
                    let progress = serde_json::json!({ "answered": answered, "total": total });
                    let _ = sqlx::query("INSERT INTO cbt_room_presence (exam_room_id, session_id, last_heartbeat_at, connection_state, progress_json) VALUES ($1, $2, now(), 'connected', $3) ON CONFLICT (session_id) DO UPDATE SET exam_room_id = EXCLUDED.exam_room_id, last_heartbeat_at = now(), connection_state = 'connected', progress_json = EXCLUDED.progress_json, updated_at = now()")
                        .bind(room_id).bind(session_id).bind(&progress).execute(pool).await;
                    let _ = sqlx::query("INSERT INTO cbt_room_events (exam_room_id, sequence_no, event_type, public_payload_json) SELECT $1, COALESCE(MAX(sequence_no), 0) + 1, 'session.heartbeat', $2 FROM cbt_room_events WHERE exam_room_id = $1")
                        .bind(room_id).bind(serde_json::json!({ "session_id": session_id, "connection_state": "connected", "progress": progress })).execute(pool).await;
                }
            }
            Json(serde_json::json!({ "data": { "session_id": session_id, "server_time": Utc::now() } })).into_response()
        }
        Ok(_) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn submit_prepare(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let row = sqlx::query("SELECT COUNT(qo.id) AS total, COUNT(a.id) FILTER (WHERE a.answer_json IS NOT NULL) AS answered, COUNT(a.id) FILTER (WHERE a.is_flagged = true) AS flagged FROM cbt_exam_question_orders qo JOIN cbt_exam_sessions s ON s.id = qo.session_id JOIN cbt_exam_participants p ON p.id = s.participant_id LEFT JOIN cbt_exam_answers a ON a.session_id = s.id AND a.question_version_id = qo.question_version_id WHERE s.id = $1 AND p.student_external_id = $2")
        .bind(session_id).bind(session.user_external_id).fetch_optional(pool).await;
    let Ok(Some(row)) = row else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let total: i64 = row.try_get("total").unwrap_or(0);
    let answered: i64 = row.try_get("answered").unwrap_or(0);
    let flagged: i64 = row.try_get("flagged").unwrap_or(0);
    Json(serde_json::json!({ "data": { "total": total, "answered": answered, "empty": total - answered, "flagged": flagged, "can_submit": true } })).into_response()
}

pub async fn submit(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let row = sqlx::query("SELECT s.status, s.deadline_at FROM cbt_exam_sessions s JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE s.id = $1 AND p.student_external_id = $2 FOR UPDATE")
        .bind(session_id).bind(session.user_external_id).fetch_optional(&mut *tx).await;
    let Ok(Some(row)) = row else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let status: String = row.try_get("status").unwrap_or_default();
    if matches!(
        status.as_str(),
        "submitted" | "auto_submitted" | "forced_submitted"
    ) {
        drop(tx);
        return receipt(State(state), Ok(session), Path(session_id))
            .await
            .into_response();
    }
    if !matches!(status.as_str(), "active" | "locked") {
        return StatusCode::CONFLICT.into_response();
    }
    let deadline: DateTime<Utc> = row.try_get("deadline_at").unwrap_or_else(|_| Utc::now());
    let completion_mode = if Utc::now() > deadline {
        "deadline"
    } else {
        "manual"
    };
    let session_status = if completion_mode == "deadline" {
        "auto_submitted"
    } else {
        "submitted"
    };
    let receipt_code = format!("CBT-{}", Uuid::new_v4().simple());
    let answer_count = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM cbt_exam_answers WHERE session_id = $1 AND answer_json IS NOT NULL",
    )
    .bind(session_id)
    .fetch_one(&mut *tx)
    .await
    .unwrap_or(0);
    let update = sqlx::query("UPDATE cbt_exam_sessions SET status = $1, submitted_at = now(), version = version + 1 WHERE id = $2")
        .bind(session_status).bind(session_id).execute(&mut *tx).await;
    let insert = sqlx::query("INSERT INTO cbt_exam_receipts (session_id, receipt_code, submitted_at, answer_count, completion_mode) VALUES ($1, $2, now(), $3, $4)")
        .bind(session_id).bind(&receipt_code).bind(answer_count as i32).bind(completion_mode).execute(&mut *tx).await;
    if update.is_err() || insert.is_err() || tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "session_id": session_id, "receipt_code": receipt_code, "submitted_at": Utc::now(), "completion_mode": completion_mode } })).into_response()
}

pub async fn receipt(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let row = sqlx::query_as::<_, ReceiptRow>("SELECT r.receipt_code, r.submitted_at, r.answer_count, r.completion_mode FROM cbt_exam_receipts r JOIN cbt_exam_sessions s ON s.id = r.session_id JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE r.session_id = $1 AND p.student_external_id = $2").bind(session_id).bind(session.user_external_id).fetch_optional(pool).await;
    match row {
        Ok(Some(row)) => Json(serde_json::json!({ "data": row })).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

fn session_payload(row: &SessionRow) -> Value {
    serde_json::json!({ "id": row.id, "exam_id": row.exam_id, "status": row.status, "started_at": row.started_at, "deadline_at": row.deadline_at, "submitted_at": row.submitted_at, "version": row.version })
}

fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn hash_json(value: &Option<Value>) -> String {
    let mut hasher = Sha256::new();
    hasher.update(serde_json::to_vec(value).unwrap_or_default());
    URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn is_school_lock_blocked(is_locked: bool, existing_session_status: Option<&str>) -> bool {
    is_locked && !matches!(existing_session_status, Some("active" | "locked"))
}

fn session_error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
) -> axum::response::Response {
    (status, Json(SessionError { code, message })).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn be_cbt_06_token_and_answer_hash_are_not_plaintext() {
        assert_ne!(hash_token("123456"), "123456");
        assert_ne!(hash_json(&Some(serde_json::json!({ "answer": "A" }))), "A");
    }

    #[test]
    fn erp_03_school_lock_blocks_new_sessions_but_preserves_active_sessions() {
        assert!(is_school_lock_blocked(true, None));
        assert!(is_school_lock_blocked(true, Some("pending")));
        assert!(!is_school_lock_blocked(true, Some("active")));
        assert!(!is_school_lock_blocked(true, Some("locked")));
        assert!(!is_school_lock_blocked(false, None));
    }
}
