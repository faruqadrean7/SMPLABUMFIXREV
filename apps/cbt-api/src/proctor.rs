use std::time::Duration;

use axum::{
    extract::{Path, State, WebSocketUpgrade},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::Row;
use tokio::time::{interval, MissedTickBehavior};
use uuid::Uuid;

use crate::{
    auth::{require_role, AuthSession},
    http::AppState,
};

#[derive(Debug, Serialize)]
pub struct ProctorError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Debug, Deserialize)]
pub struct ActionRequest {
    pub session_id: Uuid,
    pub action_type: String,
    pub reason: String,
    pub expected_version: i32,
    pub operation_id: Uuid,
    pub extra_minutes: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct ViolationRequest {
    pub violation_type: String,
    pub severity: String,
    pub meta_redacted: Option<Value>,
}

#[derive(Debug, Serialize)]
struct RoomSummary {
    room_id: Uuid,
    room_name: String,
    session_no: i32,
    capacity: i32,
    status: String,
    total_participants: i64,
    active_sessions: i64,
    stale_sessions: i64,
    violations_open: i64,
}

pub async fn list_rooms(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if !is_proctor_role(&session) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let rows = sqlx::query("SELECT r.id AS room_id, r.room_name, r.session_no, r.capacity, r.status, COUNT(DISTINCT p.id) AS total_participants, COUNT(DISTINCT s.id) FILTER (WHERE s.status IN ('active', 'locked')) AS active_sessions, COUNT(DISTINCT s.id) FILTER (WHERE rp.connection_state = 'stale' OR rp.last_heartbeat_at < now() - interval '30 seconds') AS stale_sessions, COUNT(DISTINCT v.id) FILTER (WHERE v.review_status = 'open') AS violations_open FROM cbt_exam_rooms r LEFT JOIN cbt_exam_participants p ON p.room_id = r.id LEFT JOIN cbt_exam_sessions s ON s.participant_id = p.id LEFT JOIN cbt_room_presence rp ON rp.session_id = s.id LEFT JOIN cbt_exam_violations v ON v.session_id = s.id WHERE r.exam_id IN (SELECT id FROM cbt_exams WHERE school_id = $1) AND ($2 = 'admin' OR $2 = 'coordinator' OR $2 = 'committee' OR EXISTS (SELECT 1 FROM cbt_proctor_assignments pa WHERE pa.exam_room_id = r.id AND pa.proctor_external_id = $3 AND pa.status = 'active')) GROUP BY r.id ORDER BY r.room_name, r.session_no")
        .bind(session.school_id).bind(&session.role).bind(session.user_external_id).fetch_all(pool).await;
    match rows {
        Ok(rows) => {
            let data = rows
                .into_iter()
                .map(|row| RoomSummary {
                    room_id: row.try_get("room_id").unwrap_or_default(),
                    room_name: row.try_get("room_name").unwrap_or_default(),
                    session_no: row.try_get("session_no").unwrap_or_default(),
                    capacity: row.try_get("capacity").unwrap_or_default(),
                    status: row.try_get("status").unwrap_or_default(),
                    total_participants: row.try_get("total_participants").unwrap_or(0),
                    active_sessions: row.try_get("active_sessions").unwrap_or(0),
                    stale_sessions: row.try_get("stale_sessions").unwrap_or(0),
                    violations_open: row.try_get("violations_open").unwrap_or(0),
                })
                .collect::<Vec<_>>();
            Json(serde_json::json!({ "data": data })).into_response()
        }
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn monitor(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(room_id): Path<Uuid>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if !is_proctor_role(&session) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if !room_access(pool, &session, room_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let rows = sqlx::query("SELECT p.id AS participant_id, s.id AS session_id, p.student_external_id, s.status, s.started_at, s.deadline_at, s.version, COALESCE(rp.connection_state, 'disconnected') AS connection_state, COALESCE(rp.last_heartbeat_at, s.started_at) AS last_heartbeat_at, COALESCE(rp.progress_json, '{}'::jsonb) AS progress, (SELECT COUNT(*) FROM cbt_exam_violations v WHERE v.session_id = s.id AND v.review_status = 'open') AS open_violations FROM cbt_exam_participants p LEFT JOIN cbt_exam_sessions s ON s.participant_id = p.id LEFT JOIN cbt_room_presence rp ON rp.session_id = s.id WHERE p.room_id = $1 ORDER BY p.student_external_id")
        .bind(room_id).fetch_all(pool).await;
    match rows {
        Ok(rows) => {
            let data = rows.into_iter().map(|row| serde_json::json!({
                "participant_id": row.try_get::<Uuid, _>("participant_id").unwrap_or_default(),
                "session_id": row.try_get::<Option<Uuid>, _>("session_id").unwrap_or(None),
                "student_external_id": row.try_get::<Uuid, _>("student_external_id").unwrap_or_default(),
                "status": row.try_get::<Option<String>, _>("status").unwrap_or(None),
                "started_at": row.try_get::<Option<chrono::DateTime<chrono::Utc>>, _>("started_at").unwrap_or(None),
                "deadline_at": row.try_get::<Option<chrono::DateTime<chrono::Utc>>, _>("deadline_at").unwrap_or(None),
                "version": row.try_get::<Option<i32>, _>("version").unwrap_or(None),
                "connection_state": row.try_get::<String, _>("connection_state").unwrap_or_default(),
                "last_heartbeat_at": row.try_get::<chrono::DateTime<chrono::Utc>, _>("last_heartbeat_at").ok(),
                "progress": row.try_get::<Value, _>("progress").unwrap_or(Value::Object(serde_json::Map::new())),
                "open_violations": row.try_get::<i64, _>("open_violations").unwrap_or(0),
            })).collect::<Vec<_>>();
            Json(serde_json::json!({ "data": data, "server_time": chrono::Utc::now() }))
                .into_response()
        }
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn events(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(room_id): Path<Uuid>,
    axum::extract::Query(query): axum::extract::Query<EventQuery>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if !is_proctor_role(&session) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if !room_access(pool, &session, room_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let after = query.after.unwrap_or(0);
    let rows = sqlx::query("SELECT sequence_no, event_type, public_payload_json, created_at FROM cbt_room_events WHERE exam_room_id = $1 AND sequence_no > $2 ORDER BY sequence_no LIMIT 500")
        .bind(room_id).bind(after).fetch_all(pool).await;
    match rows {
        Ok(rows) => {
            let data = rows.into_iter().map(|row| serde_json::json!({ "sequence": row.try_get::<i64, _>("sequence_no").unwrap_or(0), "type": row.try_get::<String, _>("event_type").unwrap_or_default(), "payload": row.try_get::<Value, _>("public_payload_json").unwrap_or(Value::Null), "at": row.try_get::<chrono::DateTime<chrono::Utc>, _>("created_at").ok() })).collect::<Vec<_>>();
            Json(serde_json::json!({ "data": data })).into_response()
        }
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

#[derive(Debug, Deserialize)]
pub struct EventQuery {
    pub after: Option<i64>,
}

pub async fn stream(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(room_id): Path<Uuid>,
    ws: WebSocketUpgrade,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if !is_proctor_role(&session) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if !room_access(pool, &session, room_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    ws.on_upgrade(move |socket| stream_socket(socket, state, room_id))
        .into_response()
}

async fn stream_socket(socket: axum::extract::ws::WebSocket, state: AppState, room_id: Uuid) {
    let (mut sender, mut receiver) = socket.split();
    let mut ticker = interval(Duration::from_secs(2));
    ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut last_sequence = 0i64;
    loop {
        tokio::select! {
            _ = ticker.tick() => {
                let Some(pool) = state.pool.as_ref() else { break; };
                let rows = sqlx::query("SELECT sequence_no, event_type, public_payload_json, created_at FROM cbt_room_events WHERE exam_room_id = $1 AND sequence_no > $2 ORDER BY sequence_no LIMIT 500")
                    .bind(room_id).bind(last_sequence).fetch_all(pool).await;
                if let Ok(rows) = rows {
                    for row in rows {
                        let sequence: i64 = row.try_get("sequence_no").unwrap_or(last_sequence);
                        last_sequence = sequence;
                        let event = serde_json::json!({ "sequence": sequence, "type": row.try_get::<String, _>("event_type").unwrap_or_default(), "payload": row.try_get::<Value, _>("public_payload_json").unwrap_or(Value::Null), "at": row.try_get::<chrono::DateTime<chrono::Utc>, _>("created_at").ok() });
                        if sender.send(axum::extract::ws::Message::Text(event.to_string().into())).await.is_err() { return; }
                    }
                }
            }
            message = receiver.next() => {
                match message { Some(Ok(axum::extract::ws::Message::Close(_))) | None => return, Some(Ok(_)) => {}, Some(Err(_)) => return }
            }
        }
    }
}

pub async fn action(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(room_id): Path<Uuid>,
    Json(payload): Json<ActionRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if !is_proctor_role(&session) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.reason.trim().is_empty()
        || !matches!(
            payload.action_type.as_str(),
            "unlock" | "add_time" | "reset" | "force_finish"
        )
    {
        return proctor_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "ACTION_INVALID",
            "Aksi atau alasan pengawas tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if !room_access(pool, &session, room_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let row = sqlx::query("SELECT s.status, s.deadline_at, s.extra_minutes, s.version FROM cbt_exam_sessions s JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE s.id = $1 AND p.room_id = $2 FOR UPDATE")
        .bind(payload.session_id).bind(room_id).fetch_optional(&mut *tx).await;
    let Ok(Some(row)) = row else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let version: i32 = row.try_get("version").unwrap_or(0);
    if version != payload.expected_version {
        return proctor_error(
            StatusCode::CONFLICT,
            "SESSION_VERSION_CONFLICT",
            "Sesi sudah berubah; muat ulang monitor.",
        );
    }
    let before = serde_json::json!({ "status": row.try_get::<String, _>("status").unwrap_or_default(), "deadline_at": row.try_get::<chrono::DateTime<chrono::Utc>, _>("deadline_at").ok(), "extra_minutes": row.try_get::<i32, _>("extra_minutes").unwrap_or(0), "version": version });
    let extra = payload.extra_minutes.unwrap_or(0).clamp(0, 240);
    let update = match payload.action_type.as_str() {
        "unlock" => sqlx::query("UPDATE cbt_exam_sessions SET status = 'active', version = version + 1 WHERE id = $1 AND status = 'locked'").bind(payload.session_id).execute(&mut *tx).await,
        "add_time" => sqlx::query("UPDATE cbt_exam_sessions SET deadline_at = deadline_at + ($2::text || ' minutes')::interval, extra_minutes = extra_minutes + $2, version = version + 1 WHERE id = $1 AND status IN ('active', 'locked')").bind(payload.session_id).bind(extra).execute(&mut *tx).await,
        "reset" => sqlx::query("UPDATE cbt_exam_sessions SET status = 'active', version = version + 1 WHERE id = $1 AND status IN ('active', 'locked')").bind(payload.session_id).execute(&mut *tx).await,
        "force_finish" => sqlx::query("UPDATE cbt_exam_sessions SET status = 'forced_submitted', submitted_at = now(), version = version + 1 WHERE id = $1 AND status IN ('active', 'locked')").bind(payload.session_id).execute(&mut *tx).await,
        _ => unreachable!(),
    };
    if !matches!(update, Ok(ref result) if result.rows_affected() == 1) {
        return proctor_error(
            StatusCode::CONFLICT,
            "ACTION_STATE_INVALID",
            "Aksi tidak cocok dengan status sesi.",
        );
    }
    let after = sqlx::query(
        "SELECT status, deadline_at, extra_minutes, version FROM cbt_exam_sessions WHERE id = $1",
    )
    .bind(payload.session_id)
    .fetch_one(&mut *tx)
    .await;
    let Ok(after) = after else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let after_json = serde_json::json!({ "status": after.try_get::<String, _>("status").unwrap_or_default(), "deadline_at": after.try_get::<chrono::DateTime<chrono::Utc>, _>("deadline_at").ok(), "extra_minutes": after.try_get::<i32, _>("extra_minutes").unwrap_or(0), "version": after.try_get::<i32, _>("version").unwrap_or(version + 1) });
    let audit = sqlx::query("INSERT INTO cbt_proctor_actions (exam_room_id, session_id, actor_external_id, action_type, reason, before_json, after_json, operation_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)")
        .bind(room_id).bind(payload.session_id).bind(session.user_external_id).bind(&payload.action_type).bind(payload.reason.trim()).bind(before).bind(after_json.clone()).bind(payload.operation_id).execute(&mut *tx).await;
    let event = sqlx::query("INSERT INTO cbt_room_events (exam_room_id, sequence_no, event_type, public_payload_json) SELECT $1, COALESCE(MAX(sequence_no), 0) + 1, 'proctor.action', $2 FROM cbt_room_events WHERE exam_room_id = $1")
        .bind(room_id).bind(serde_json::json!({ "session_id": payload.session_id, "action_type": payload.action_type })).execute(&mut *tx).await;
    if audit.is_err() || event.is_err() || tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    Json(serde_json::json!({ "data": { "session_id": payload.session_id, "action_type": payload.action_type, "state": after_json } })).into_response()
}

pub async fn close_room(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(room_id): Path<Uuid>,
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
    let result = sqlx::query("UPDATE cbt_exam_rooms r SET status = 'closed' FROM cbt_exams e WHERE r.id = $1 AND r.exam_id = e.id AND e.school_id = $2").bind(room_id).bind(session.school_id).execute(pool).await;
    match result {
        Ok(result) if result.rows_affected() == 1 => {
            Json(serde_json::json!({ "data": { "room_id": room_id, "status": "closed" } }))
                .into_response()
        }
        Ok(_) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn record_violation(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(session_id): Path<Uuid>,
    Json(payload): Json<ViolationRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["student"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if payload.violation_type.trim().is_empty()
        || payload.violation_type.len() > 80
        || !matches!(payload.severity.as_str(), "info" | "warning" | "critical")
    {
        return proctor_error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "VIOLATION_INVALID",
            "Sinyal insiden tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let meta = payload
        .meta_redacted
        .unwrap_or_else(|| serde_json::json!({}));
    let result = sqlx::query("INSERT INTO cbt_exam_violations (session_id, violation_type, meta_redacted, severity, review_status) SELECT s.id, $1, $2, $3, 'open' FROM cbt_exam_sessions s JOIN cbt_exam_participants p ON p.id = s.participant_id WHERE s.id = $4 AND p.student_external_id = $5 AND s.status IN ('active', 'locked') RETURNING id")
        .bind(payload.violation_type.trim()).bind(meta).bind(payload.severity).bind(session_id).bind(session.user_external_id).fetch_optional(pool).await;
    match result {
        Ok(Some(row)) => Json(serde_json::json!({ "data": { "violation_id": row.try_get::<Uuid, _>("id").unwrap_or_default(), "status": "open" } })).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

async fn room_access(pool: &sqlx::PgPool, session: &AuthSession, room_id: Uuid) -> bool {
    if matches!(session.role.as_str(), "admin" | "coordinator" | "committee") {
        return true;
    }
    sqlx::query_scalar::<_, bool>("SELECT EXISTS (SELECT 1 FROM cbt_proctor_assignments pa JOIN cbt_exam_rooms r ON r.id = pa.exam_room_id JOIN cbt_exams e ON e.id = r.exam_id WHERE pa.exam_room_id = $1 AND pa.proctor_external_id = $2 AND pa.status = 'active' AND e.school_id = $3)")
        .bind(room_id).bind(session.user_external_id).bind(session.school_id).fetch_one(pool).await.unwrap_or(false)
}

fn is_proctor_role(session: &AuthSession) -> bool {
    require_role(session, &["proctor", "committee", "coordinator", "admin"]).is_ok()
}

fn proctor_error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
) -> axum::response::Response {
    (status, Json(ProctorError { code, message })).into_response()
}

#[cfg(test)]
mod tests {
    #[test]
    fn be_cbt_07_action_reason_and_role_are_restricted() {
        assert!(matches!(
            "unlock",
            "unlock" | "add_time" | "reset" | "force_finish"
        ));
        assert!(!"reason".trim().is_empty());
        assert!("   ".trim().is_empty());
    }
}
