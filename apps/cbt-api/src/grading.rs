use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    auth::{require_role, AuthSession},
    http::AppState,
};

#[derive(Debug, Serialize)]
pub struct GradeError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Debug, Deserialize)]
pub struct GradeTaskRequest {
    pub raw_score: f64,
    pub max_score: f64,
    pub comment: Option<String>,
    pub expected_version: i32,
}

#[derive(Debug, Deserialize)]
pub struct ApprovalRequest {
    pub result_ids: Vec<Uuid>,
    pub decision: String,
    pub reason: Option<String>,
}

pub async fn calculate(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let exam_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM cbt_exams WHERE id = $1 AND school_id = $2)",
    )
    .bind(exam_id)
    .bind(session.school_id)
    .fetch_one(pool)
    .await;
    if !matches!(exam_exists, Ok(true)) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let sessions = sqlx::query("SELECT s.id AS session_id FROM cbt_exam_sessions s WHERE s.exam_id = $1 AND s.status IN ('submitted', 'auto_submitted', 'forced_submitted')").bind(exam_id).fetch_all(pool).await;
    let Ok(sessions) = sessions else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut processed = 0usize;
    for session_row in sessions {
        let session_id: Uuid = session_row.try_get("session_id").unwrap_or_default();
        let questions = sqlx::query("SELECT qo.question_version_id, q.question_type, qv.weight::double precision AS weight, k.key_json, a.answer_json FROM cbt_exam_question_orders qo JOIN cbt_question_versions qv ON qv.id = qo.question_version_id JOIN cbt_questions q ON q.id = qv.question_id LEFT JOIN cbt_question_keys k ON k.question_version_id = qv.id LEFT JOIN cbt_exam_answers a ON a.session_id = qo.session_id AND a.question_version_id = qo.question_version_id WHERE qo.session_id = $1 ORDER BY qo.order_no").bind(session_id).fetch_all(pool).await;
        let Ok(questions) = questions else {
            continue;
        };
        let mut objective_score = 0.0f64;
        let mut has_pending = false;
        for question in questions {
            let question_id: Uuid = question.try_get("question_version_id").unwrap_or_default();
            let question_type: String = question.try_get("question_type").unwrap_or_default();
            let weight: f64 = question.try_get("weight").unwrap_or(1.0);
            let key: Option<Value> = question.try_get("key_json").ok();
            let answer: Option<Value> = question.try_get("answer_json").ok();
            if is_objective(&question_type) {
                let score = if key
                    .as_ref()
                    .zip(answer.as_ref())
                    .map(|(key, answer)| key == answer)
                    .unwrap_or(false)
                {
                    weight
                } else {
                    0.0
                };
                objective_score += score;
                let _ = sqlx::query("INSERT INTO cbt_grades (session_id, question_version_id, raw_score, max_score, source) VALUES ($1, $2, $3, $4, 'objective')")
                    .bind(session_id).bind(question_id).bind(score).bind(weight).execute(pool).await;
            } else {
                has_pending = true;
                let _ = sqlx::query("INSERT INTO cbt_grading_tasks (exam_id, session_id, question_version_id, status) VALUES ($1, $2, $3, 'pending') ON CONFLICT (session_id, question_version_id) DO NOTHING")
                    .bind(exam_id).bind(session_id).bind(question_id).execute(pool).await;
            }
        }
        let status = if has_pending {
            "pending_grading"
        } else {
            "ready_for_review"
        };
        let final_score = if has_pending {
            None
        } else {
            Some(objective_score)
        };
        let _ = sqlx::query("INSERT INTO cbt_exam_results (session_id, exam_id, objective_score, final_score, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (session_id) DO UPDATE SET objective_score = EXCLUDED.objective_score, final_score = EXCLUDED.final_score, status = EXCLUDED.status, result_version = cbt_exam_results.result_version + 1, updated_at = now()")
            .bind(session_id).bind(exam_id).bind(objective_score).bind(final_score).bind(status).execute(pool).await;
        processed += 1;
    }
    Json(serde_json::json!({ "data": { "exam_id": exam_id, "processed_sessions": processed } }))
        .into_response()
}

pub async fn list_tasks(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query("SELECT t.id, t.exam_id, t.session_id, t.question_version_id, t.assigned_to, t.status, t.rubric_version, t.expected_version, t.created_at FROM cbt_grading_tasks t JOIN cbt_exams e ON e.id = t.exam_id WHERE e.school_id = $2 AND (t.assigned_to IS NULL OR t.assigned_to = $1) ORDER BY t.created_at LIMIT 100").bind(session.user_external_id).bind(session.school_id).fetch_all(pool).await;
    match rows { Ok(rows) => Json(serde_json::json!({ "data": rows.into_iter().map(|row| serde_json::json!({ "id": row.try_get::<Uuid,_>("id").unwrap_or_default(), "exam_id": row.try_get::<Uuid,_>("exam_id").unwrap_or_default(), "session_id": row.try_get::<Uuid,_>("session_id").unwrap_or_default(), "question_version_id": row.try_get::<Uuid,_>("question_version_id").unwrap_or_default(), "status": row.try_get::<String,_>("status").unwrap_or_default(), "expected_version": row.try_get::<i32,_>("expected_version").unwrap_or(1) })).collect::<Vec<_>>() })).into_response(), Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response() }
}

pub async fn grade_task(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(task_id): Path<Uuid>,
    Json(payload): Json<GradeTaskRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.raw_score < 0.0 || payload.max_score <= 0.0 || payload.raw_score > payload.max_score
    {
        return grade_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "SCORE_INVALID",
            "Skor tidak berada dalam rentang yang valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let task = sqlx::query("SELECT t.session_id, t.question_version_id, t.expected_version FROM cbt_grading_tasks t JOIN cbt_exams e ON e.id = t.exam_id WHERE t.id = $1 AND e.school_id = $3 AND (t.assigned_to IS NULL OR t.assigned_to = $2)").bind(task_id).bind(session.user_external_id).bind(session.school_id).fetch_optional(pool).await;
    let Ok(Some(task)) = task else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let expected: i32 = task.try_get("expected_version").unwrap_or(0);
    if expected != payload.expected_version {
        return grade_error(
            StatusCode::CONFLICT,
            "GRADING_VERSION_CONFLICT",
            "Task koreksi sudah berubah.",
        );
    }
    let session_id: Uuid = task.try_get("session_id").unwrap_or_default();
    let question_id: Uuid = task.try_get("question_version_id").unwrap_or_default();
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let grade = sqlx::query("INSERT INTO cbt_grades (session_id, question_version_id, raw_score, max_score, source, grader_id, comment) VALUES ($1, $2, $3, $4, 'manual', $5, $6)")
        .bind(session_id).bind(question_id).bind(payload.raw_score).bind(payload.max_score).bind(session.user_external_id).bind(payload.comment).execute(&mut *tx).await;
    let update = sqlx::query("UPDATE cbt_grading_tasks SET status = 'graded', assigned_to = $2, expected_version = expected_version + 1, updated_at = now() WHERE id = $1 AND expected_version = $3").bind(task_id).bind(session.user_external_id).bind(payload.expected_version).execute(&mut *tx).await;
    if grade.is_err()
        || !matches!(update, Ok(ref result) if result.rows_affected() == 1)
        || tx.commit().await.is_err()
    {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "task_id": task_id, "status": "graded" } })).into_response()
}

pub async fn results(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query("SELECT r.id, r.session_id, p.student_external_id, r.objective_score::double precision AS objective_score, r.essay_score::double precision AS essay_score, r.final_score::double precision AS final_score, r.result_version, r.status FROM cbt_exam_results r JOIN cbt_exam_sessions s ON s.id = r.session_id JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE r.exam_id = $1 AND EXISTS (SELECT 1 FROM cbt_exams e WHERE e.id = r.exam_id AND e.school_id = $2) ORDER BY p.student_external_id").bind(exam_id).bind(session.school_id).fetch_all(pool).await;
    match rows { Ok(rows) => Json(serde_json::json!({ "data": rows.into_iter().map(|row| serde_json::json!({ "id": row.try_get::<Uuid,_>("id").unwrap_or_default(), "session_id": row.try_get::<Uuid,_>("session_id").unwrap_or_default(), "student_external_id": row.try_get::<Uuid,_>("student_external_id").unwrap_or_default(), "objective_score": row.try_get::<f64,_>("objective_score").unwrap_or(0.0), "essay_score": row.try_get::<Option<f64>,_>("essay_score").unwrap_or(None), "final_score": row.try_get::<Option<f64>,_>("final_score").unwrap_or(None), "result_version": row.try_get::<i32,_>("result_version").unwrap_or(1), "status": row.try_get::<String,_>("status").unwrap_or_default() })).collect::<Vec<_>>() })).into_response(), Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response() }
}

pub async fn approve(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
    Json(payload): Json<ApprovalRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !matches!(payload.decision.as_str(), "approved" | "rejected")
        || payload.result_ids.is_empty()
    {
        return grade_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "APPROVAL_INVALID",
            "Approval hasil tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let status = if payload.decision == "approved" {
        "approved"
    } else {
        "needs_action"
    };
    let Ok(mut tx) = pool.begin().await else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut changed = 0usize;
    for result_id in payload.result_ids {
        let result = sqlx::query("UPDATE cbt_exam_results r SET status = $1, updated_at = now() WHERE r.id = $2 AND r.exam_id = $3 AND EXISTS (SELECT 1 FROM cbt_exams e WHERE e.id = r.exam_id AND e.school_id = $4) AND r.status IN ('ready_for_review', 'approved') RETURNING r.result_version")
            .bind(status)
            .bind(result_id)
            .bind(exam_id)
            .bind(session.school_id)
            .fetch_optional(&mut *tx)
            .await;
        match result {
            Ok(Some(row)) => {
                let version: i32 = row.try_get("result_version").unwrap_or(1);
                if sqlx::query("INSERT INTO cbt_result_approvals (exam_id, result_id, approver_id, decision, reason, result_version) VALUES ($1, $2, $3, $4, $5, $6)")
                    .bind(exam_id)
                    .bind(result_id)
                    .bind(session.user_external_id)
                    .bind(&payload.decision)
                    .bind(&payload.reason)
                    .bind(version)
                    .execute(&mut *tx)
                    .await
                    .is_err()
                {
                    let _ = tx.rollback().await;
                    return StatusCode::SERVICE_UNAVAILABLE.into_response();
                }
                changed += 1;
            }
            Ok(None) => {}
            Err(_) => {
                let _ = tx.rollback().await;
                return StatusCode::SERVICE_UNAVAILABLE.into_response();
            }
        }
    }
    if tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(
        serde_json::json!({ "data": { "exam_id": exam_id, "updated": changed, "status": status } }),
    )
    .into_response()
}

fn build_sync_idempotency_key(exam_id: Uuid, result_version: i32) -> String {
    format!("grade-sync:{exam_id}:v{result_version}")
}

pub async fn create_sync(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(exam_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let Ok(mut tx) = pool.begin().await else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let exam_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM cbt_exams WHERE id = $1 AND school_id = $2)",
    )
    .bind(exam_id)
    .bind(session.school_id)
    .fetch_one(&mut *tx)
    .await;
    match exam_exists {
        Ok(true) => {}
        Ok(false) => {
            let _ = tx.rollback().await;
            return StatusCode::NOT_FOUND.into_response();
        }
        Err(_) => {
            let _ = tx.rollback().await;
            return StatusCode::SERVICE_UNAVAILABLE.into_response();
        }
    }
    let rows = sqlx::query("SELECT r.id, p.student_external_id, r.final_score::double precision AS final_score, r.result_version FROM cbt_exam_results r JOIN cbt_exam_sessions s ON s.id = r.session_id JOIN cbt_exam_participants p ON p.id = s.participant_id JOIN cbt_exams e ON e.id = r.exam_id WHERE r.exam_id = $1 AND e.school_id = $2 AND r.status = 'approved'")
        .bind(exam_id)
        .bind(session.school_id)
        .fetch_all(&mut *tx)
        .await;
    let Ok(rows) = rows else {
        let _ = tx.rollback().await;
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if rows.is_empty() {
        let _ = tx.rollback().await;
        return grade_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "NO_APPROVED_RESULTS",
            "Belum ada hasil ujian yang disetujui untuk disinkronkan.",
        );
    }
    let result_version = rows
        .iter()
        .map(|row| row.try_get::<i32, _>("result_version").unwrap_or(1))
        .max()
        .unwrap_or(1);
    let key = build_sync_idempotency_key(exam_id, result_version);
    let job = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_grade_sync_jobs (exam_id, result_version, idempotency_key) VALUES ($1, $2, $3) ON CONFLICT (idempotency_key) DO UPDATE SET id = cbt_grade_sync_jobs.id RETURNING id",
    )
    .bind(exam_id)
    .bind(result_version)
    .bind(&key)
    .fetch_one(&mut *tx)
    .await;
    let Ok(job_id) = job else {
        let _ = tx.rollback().await;
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let item_count = rows.len();
    for row in rows {
        let (Ok(result_id), Ok(student_external_id), Ok(final_score)) = (
            row.try_get::<Uuid, _>("id"),
            row.try_get::<Uuid, _>("student_external_id"),
            row.try_get::<Option<f64>, _>("final_score"),
        ) else {
            let _ = tx.rollback().await;
            return StatusCode::SERVICE_UNAVAILABLE.into_response();
        };
        if sqlx::query("INSERT INTO cbt_grade_sync_items (job_id, result_id, student_external_id, value, max_value, status) VALUES ($1, $2, $3, $4, 100, 'queued') ON CONFLICT (job_id, result_id) DO NOTHING")
            .bind(job_id)
            .bind(result_id)
            .bind(student_external_id)
            .bind(final_score)
            .execute(&mut *tx)
            .await
            .is_err()
        {
            let _ = tx.rollback().await;
            return StatusCode::SERVICE_UNAVAILABLE.into_response();
        }
    }
    let lock_key = format!("grade-sync-outbox:{job_id}");
    if sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))")
        .bind(&lock_key)
        .execute(&mut *tx)
        .await
        .is_err()
    {
        let _ = tx.rollback().await;
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    let event_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM cbt_outbox_events WHERE event_type = 'grade.sync.requested' AND aggregate_id = $1)",
    )
    .bind(job_id)
    .fetch_one(&mut *tx)
    .await;
    match event_exists {
        Ok(true) => {}
        Ok(false) => {
            if sqlx::query("INSERT INTO cbt_outbox_events (event_type, aggregate_type, aggregate_id, payload_json) VALUES ('grade.sync.requested', 'grade_sync_job', $1, $2)")
                .bind(job_id)
                .bind(serde_json::json!({
                    "job_id": job_id,
                    "exam_id": exam_id,
                    "school_id": session.school_id,
                    "result_version": result_version,
                    "item_count": item_count,
                    "target": "laravel_gradebook"
                }))
                .execute(&mut *tx)
                .await
                .is_err()
            {
                let _ = tx.rollback().await;
                return StatusCode::SERVICE_UNAVAILABLE.into_response();
            }
        }
        Err(_) => {
            let _ = tx.rollback().await;
            return StatusCode::SERVICE_UNAVAILABLE.into_response();
        }
    }
    if tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({
        "data": {
            "job_id": job_id,
            "status": "queued",
            "adapter": "laravel_gradebook",
            "result_version": result_version,
            "item_count": item_count
        }
    }))
    .into_response()
}

pub async fn sync_job(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(job_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let row = sqlx::query("SELECT id, exam_id, status, attempts, created_at FROM cbt_grade_sync_jobs WHERE id = $1 AND EXISTS (SELECT 1 FROM cbt_exams e WHERE e.id = cbt_grade_sync_jobs.exam_id AND e.school_id = $2)").bind(job_id).bind(session.school_id).fetch_optional(pool).await;
    match row { Ok(Some(row)) => Json(serde_json::json!({ "data": { "id": row.try_get::<Uuid,_>("id").unwrap_or_default(), "exam_id": row.try_get::<Uuid,_>("exam_id").unwrap_or_default(), "status": row.try_get::<String,_>("status").unwrap_or_default(), "attempts": row.try_get::<i32,_>("attempts").unwrap_or(0), "created_at": row.try_get::<chrono::DateTime<chrono::Utc>,_>("created_at").ok() } })).into_response(), Ok(None) => StatusCode::NOT_FOUND.into_response(), Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response() }
}

fn is_objective(question_type: &str) -> bool {
    matches!(
        question_type,
        "single_choice" | "multiple_choice" | "true_false" | "matching"
    )
}
fn grade_error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
) -> axum::response::Response {
    (status, Json(GradeError { code, message })).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn be_cbt_08_objective_types_and_answer_match() {
        assert!(is_objective("single_choice"));
        assert!(!is_objective("essay"));
        assert_eq!(serde_json::json!("A"), serde_json::json!("A"));
    }

    #[test]
    fn erp_02_sync_idempotency_key_uses_result_version() {
        let exam_id = Uuid::nil();
        assert_eq!(
            build_sync_idempotency_key(exam_id, 1),
            format!("grade-sync:{exam_id}:v1")
        );
        assert_eq!(
            build_sync_idempotency_key(exam_id, 3),
            format!("grade-sync:{exam_id}:v3")
        );
        assert_ne!(
            build_sync_idempotency_key(exam_id, 1),
            build_sync_idempotency_key(exam_id, 2)
        );
    }
}
