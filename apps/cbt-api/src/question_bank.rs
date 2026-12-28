use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::{require_role, AuthSession},
    http::AppState,
};

const QUESTION_TYPES: [&str; 6] = [
    "single_choice",
    "multiple_choice",
    "true_false",
    "short_answer",
    "essay",
    "matching",
];

#[derive(Debug, Serialize)]
pub struct ApiError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Debug, Deserialize)]
pub struct CreateBankRequest {
    pub name: String,
    pub subject_external_id: Uuid,
    pub grade_level: Option<String>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct BankRow {
    pub id: Uuid,
    pub subject_external_id: Uuid,
    pub grade_level: Option<String>,
    pub name: String,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateQuestionRequest {
    pub bank_id: Uuid,
    pub question_type: String,
    pub body: Value,
    pub options: Option<Vec<QuestionOptionInput>>,
    pub difficulty: Option<String>,
    pub cognitive_level: Option<String>,
    pub cp_code: Option<String>,
    pub weight: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct QuestionOptionInput {
    pub option_key: String,
    pub body: Value,
}

#[derive(Debug, Deserialize)]
pub struct KeyRequest {
    pub key: Value,
}

#[derive(Debug, Serialize)]
pub struct QuestionResponse {
    pub id: Uuid,
    pub bank_id: Uuid,
    pub question_type: String,
    pub version: i32,
    pub body: Value,
    pub options: Vec<QuestionOptionResponse>,
    pub status: String,
}

#[derive(Debug, Serialize, FromRow)]
pub struct QuestionOptionResponse {
    pub option_key: String,
    pub body_json: Value,
    pub sort_order: i32,
}

#[derive(Debug, Deserialize)]
pub struct ImportRequest {
    pub filename: String,
    pub file_sha256: String,
    pub rows: Vec<ImportRow>,
}

#[derive(Debug, Deserialize)]
pub struct ImportRow {
    pub row_number: i32,
    pub question_type: String,
    pub body: Value,
    pub options: Option<Vec<QuestionOptionInput>>,
}

#[derive(Debug, Serialize)]
pub struct ImportResponse {
    pub import_id: Uuid,
    pub status: &'static str,
    pub valid_rows: usize,
    pub error_count: usize,
}

#[derive(Debug, Deserialize)]
pub struct PrepareMediaRequest {
    pub owner_type: String,
    pub owner_id: Uuid,
    pub mime: String,
    pub size_bytes: i64,
    pub checksum_sha256: String,
}

#[derive(Debug, Serialize, FromRow)]
struct QuestionHead {
    id: Uuid,
    bank_id: Uuid,
    question_type: String,
    version: i32,
    body_json: Value,
    status: String,
}

pub async fn list_banks(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Query(query): Query<ListQuery>,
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
    let limit = query.limit.unwrap_or(50).clamp(1, 100);
    let rows = sqlx::query_as::<_, BankRow>(
        "SELECT id, subject_external_id, grade_level, name, status, created_at::text FROM cbt_question_banks WHERE school_id = $1 AND owner_external_id = $2 ORDER BY created_at DESC LIMIT $3",
    )
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(limit)
    .fetch_all(pool)
    .await;

    match rows {
        Ok(data) => Json(serde_json::json!({ "data": data })).into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub limit: Option<i64>,
}

pub async fn create_bank(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Json(payload): Json<CreateBankRequest>,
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
    let name = payload.name.trim();
    if name.is_empty() || name.len() > 180 {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "INVALID_BANK_NAME",
            "Nama bank soal wajib diisi.",
        );
    }
    let row = sqlx::query_as::<_, BankRow>(
        "INSERT INTO cbt_question_banks (school_id, owner_external_id, subject_external_id, grade_level, name, status) VALUES ($1, $2, $3, $4, $5, 'draft') RETURNING id, subject_external_id, grade_level, name, status, created_at::text",
    )
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(payload.subject_external_id)
    .bind(payload.grade_level)
    .bind(name)
    .fetch_one(pool)
    .await;
    match row {
        Ok(data) => (
            StatusCode::CREATED,
            Json(serde_json::json!({ "data": data })),
        )
            .into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn create_question(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Json(payload): Json<CreateQuestionRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !valid_question_type(&payload.question_type) || !payload.body.is_object() {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "INVALID_QUESTION",
            "Tipe dan isi butir tidak valid.",
        );
    }
    if let Err(message) = validate_options(&payload.question_type, payload.options.as_deref()) {
        return error(StatusCode::UNPROCESSABLE_ENTITY, "INVALID_OPTIONS", message);
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(_) => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let bank_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM cbt_question_banks WHERE id = $1 AND school_id = $2 AND (owner_external_id = $3 OR $4 = 'admin'))",
    )
    .bind(payload.bank_id)
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(&session.role)
    .fetch_one(&mut *tx)
    .await;
    if !matches!(bank_exists, Ok(true)) {
        return error(
            StatusCode::NOT_FOUND,
            "BANK_NOT_FOUND",
            "Bank soal tidak ditemukan.",
        );
    }
    let question_id = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_questions (bank_id, question_type, status) VALUES ($1, $2, 'draft') RETURNING id",
    )
    .bind(payload.bank_id)
    .bind(&payload.question_type)
    .fetch_one(&mut *tx)
    .await;
    let Ok(question_id) = question_id else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let version_id = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_question_versions (question_id, version, body_json, difficulty, cognitive_level, cp_code, weight, status, created_by) VALUES ($1, 1, $2, $3, $4, $5, $6, 'draft', $7) RETURNING id",
    )
    .bind(question_id)
    .bind(payload.body)
    .bind(payload.difficulty)
    .bind(payload.cognitive_level)
    .bind(payload.cp_code)
    .bind(payload.weight.unwrap_or(1.0))
    .bind(session.user_external_id)
    .fetch_one(&mut *tx)
    .await;
    let Ok(version_id) = version_id else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    if let Some(options) = payload.options {
        for (sort_order, option) in options.into_iter().enumerate() {
            if sqlx::query("INSERT INTO cbt_question_options (question_version_id, option_key, body_json, sort_order) VALUES ($1, $2, $3, $4)")
                .bind(version_id)
                .bind(option.option_key)
                .bind(option.body)
                .bind(sort_order as i32)
                .execute(&mut *tx)
                .await
                .is_err()
            {
                return StatusCode::UNPROCESSABLE_ENTITY.into_response();
            }
        }
    }
    if sqlx::query(
        "UPDATE cbt_questions SET current_version_id = $1, updated_at = now() WHERE id = $2",
    )
    .bind(version_id)
    .bind(question_id)
    .execute(&mut *tx)
    .await
    .is_err()
    {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    if tx.commit().await.is_err() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    (
        StatusCode::CREATED,
        Json(serde_json::json!({ "data": { "id": question_id, "version": 1, "status": "draft" } })),
    )
        .into_response()
}

pub async fn get_question(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(question_id): Path<Uuid>,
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
    let head = sqlx::query_as::<_, QuestionHead>(
        "SELECT q.id, q.bank_id, q.question_type, v.version, v.body_json, q.status FROM cbt_questions q JOIN cbt_question_versions v ON v.id = q.current_version_id JOIN cbt_question_banks b ON b.id = q.bank_id WHERE q.id = $1 AND b.school_id = $2 AND (b.owner_external_id = $3 OR $4 = 'admin')",
    )
    .bind(question_id)
    .bind(session.school_id)
    .bind(session.user_external_id)
    .fetch_optional(pool)
    .await;
    let Ok(Some(head)) = head else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let options = sqlx::query_as::<_, QuestionOptionResponse>(
        "SELECT option_key, body_json, sort_order FROM cbt_question_options WHERE question_version_id = (SELECT current_version_id FROM cbt_questions WHERE id = $1) ORDER BY sort_order",
    )
    .bind(question_id)
    .fetch_all(pool)
    .await;
    match options {
        Ok(options) => Json(serde_json::json!({ "data": QuestionResponse { id: head.id, bank_id: head.bank_id, question_type: head.question_type, version: head.version, body: head.body_json, options, status: head.status } })).into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn set_key(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(question_id): Path<Uuid>,
    Json(payload): Json<KeyRequest>,
) -> impl IntoResponse {
    let Ok(session) = session else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if require_role(&session, &["teacher", "coordinator", "admin"]).is_err() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !payload.key.is_object() && !payload.key.is_array() && !payload.key.is_string() {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "INVALID_KEY",
            "Kunci jawaban tidak valid.",
        );
    }
    let Some(pool) = state.pool.as_ref() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let key_hash = hash_json(&payload.key);
    let result = sqlx::query(
        "INSERT INTO cbt_question_keys (question_version_id, key_json, key_hash, created_by) SELECT current_version_id, $1, $2, $3 FROM cbt_questions q JOIN cbt_question_banks b ON b.id = q.bank_id WHERE q.id = $4 AND b.school_id = $5 ON CONFLICT (question_version_id) DO UPDATE SET key_json = EXCLUDED.key_json, key_hash = EXCLUDED.key_hash, created_by = EXCLUDED.created_by, updated_at = now()",
    )
    .bind(payload.key)
    .bind(key_hash)
    .bind(session.user_external_id)
    .bind(question_id)
    .bind(session.school_id)
    .execute(pool)
    .await;
    match result {
        Ok(result) if result.rows_affected() == 1 => StatusCode::NO_CONTENT.into_response(),
        Ok(_) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn finalize_question(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Path(question_id): Path<Uuid>,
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
    let result = sqlx::query(
        "UPDATE cbt_questions q SET status = 'finalized', updated_at = now() FROM cbt_question_banks b WHERE b.id = q.bank_id AND q.id = $1 AND b.school_id = $2 AND EXISTS (SELECT 1 FROM cbt_question_keys k WHERE k.question_version_id = q.current_version_id)",
    )
    .bind(question_id)
    .bind(session.school_id)
    .execute(pool)
    .await;
    if !matches!(result, Ok(ref result) if result.rows_affected() == 1) {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "QUESTION_NOT_READY",
            "Butir belum memiliki kunci jawaban atau tidak ditemukan.",
        );
    }
    let version = sqlx::query("UPDATE cbt_question_versions SET status = 'finalized' WHERE question_id = $1 AND id = (SELECT current_version_id FROM cbt_questions WHERE id = $1)")
        .bind(question_id)
        .execute(pool)
        .await;
    match version {
        Ok(_) => Json(serde_json::json!({ "data": { "id": question_id, "status": "finalized" } }))
            .into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

pub async fn validate_import(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Json(payload): Json<ImportRequest>,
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
    let source_format = match payload
        .filename
        .rsplit('.')
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "json" | "csv" | "xlsx" => payload
            .filename
            .rsplit('.')
            .next()
            .unwrap()
            .to_ascii_lowercase(),
        _ => {
            return error(
                StatusCode::UNPROCESSABLE_ENTITY,
                "UNSUPPORTED_IMPORT_FORMAT",
                "Format import harus JSON, CSV, atau XLSX.",
            )
        }
    };
    if payload.rows.len() > 5000 || payload.file_sha256.len() != 64 {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "INVALID_IMPORT",
            "File import tidak valid atau melebihi batas baris.",
        );
    }
    let import_id = sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO cbt_import_runs (school_id, actor_external_id, filename_hash, source_format, status, summary_json) VALUES ($1, $2, $3, $4, 'validating', '{}'::jsonb) RETURNING id",
    )
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(payload.file_sha256)
    .bind(source_format)
    .fetch_one(pool)
    .await;
    let Ok(import_id) = import_id else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    let mut errors = Vec::new();
    for row in &payload.rows {
        if row.row_number < 1 {
            errors.push((
                row.row_number.max(1),
                "row_number",
                "ROW_NUMBER_INVALID",
                "Nomor baris tidak valid.",
            ));
        }
        if !valid_question_type(&row.question_type) {
            errors.push((
                row.row_number.max(1),
                "question_type",
                "QUESTION_TYPE_INVALID",
                "Tipe butir tidak didukung.",
            ));
        }
        if !row.body.is_object() {
            errors.push((
                row.row_number.max(1),
                "body",
                "BODY_INVALID",
                "Isi butir harus berupa object JSON.",
            ));
        }
        if let Err(message) = validate_options(&row.question_type, row.options.as_deref()) {
            errors.push((row.row_number.max(1), "options", "OPTIONS_INVALID", message));
        }
    }
    for (row_number, field, code, message) in &errors {
        let _ = sqlx::query("INSERT INTO cbt_import_errors (import_run_id, row_number, field, code, message) VALUES ($1, $2, $3, $4, $5)")
            .bind(import_id)
            .bind(row_number)
            .bind(field)
            .bind(code)
            .bind(message)
            .execute(pool)
            .await;
    }
    let status = if errors.is_empty() {
        "validated"
    } else {
        "failed"
    };
    let _ = sqlx::query("UPDATE cbt_import_runs SET status = $1, summary_json = $2, finished_at = now() WHERE id = $3")
        .bind(status)
        .bind(serde_json::json!({ "rows": payload.rows.len(), "errors": errors.len() }))
        .bind(import_id)
        .execute(pool)
        .await;
    (
        if errors.is_empty() {
            StatusCode::OK
        } else {
            StatusCode::UNPROCESSABLE_ENTITY
        },
        Json(ImportResponse {
            import_id,
            status,
            valid_rows: payload.rows.len().saturating_sub(errors.len()),
            error_count: errors.len(),
        }),
    )
        .into_response()
}

pub async fn prepare_media(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
    Json(payload): Json<PrepareMediaRequest>,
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
    if !matches!(
        payload.owner_type.as_str(),
        "question" | "question_version" | "rubric"
    ) || !allowed_media_mime(&payload.mime)
        || payload.size_bytes <= 0
        || payload.size_bytes > 5 * 1024 * 1024
        || payload.checksum_sha256.len() != 64
    {
        return error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "MEDIA_INVALID",
            "Metadata media tidak memenuhi batas keamanan.",
        );
    }
    let media_id = Uuid::new_v4();
    let object_key = format!("cbt/{}/{media_id}", session.school_id);
    let result = sqlx::query(
        "INSERT INTO cbt_media (id, school_id, owner_external_id, owner_type, owner_id, object_key, mime, size_bytes, checksum_sha256, visibility) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'private')",
    )
    .bind(media_id)
    .bind(session.school_id)
    .bind(session.user_external_id)
    .bind(payload.owner_type)
    .bind(payload.owner_id)
    .bind(&object_key)
    .bind(payload.mime)
    .bind(payload.size_bytes)
    .bind(payload.checksum_sha256)
    .execute(pool)
    .await;
    match result {
        Ok(_) => (
            StatusCode::CREATED,
            Json(serde_json::json!({
                "data": {
                    "media_id": media_id,
                    "object_key": object_key,
                    "visibility": "private",
                    "upload": "object-storage-adapter-pending"
                }
            })),
        )
            .into_response(),
        Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
    }
}

fn valid_question_type(question_type: &str) -> bool {
    QUESTION_TYPES.contains(&question_type)
}

fn allowed_media_mime(mime: &str) -> bool {
    matches!(
        mime,
        "image/png" | "image/jpeg" | "image/webp" | "audio/mpeg" | "audio/ogg"
    )
}

fn validate_options(
    question_type: &str,
    options: Option<&[QuestionOptionInput]>,
) -> Result<(), &'static str> {
    let Some(options) = options else {
        if matches!(
            question_type,
            "single_choice" | "multiple_choice" | "matching"
        ) {
            return Err("Tipe butir ini wajib memiliki opsi.");
        }
        return Ok(());
    };
    if options
        .iter()
        .any(|option| option.option_key.trim().is_empty() || !option.body.is_object())
    {
        return Err("Opsi butir tidak valid.");
    }
    if options
        .windows(2)
        .any(|pair| pair[0].option_key == pair[1].option_key)
    {
        return Err("Kunci opsi harus unik.");
    }
    if matches!(
        question_type,
        "single_choice" | "multiple_choice" | "matching"
    ) && options.len() < 2
    {
        return Err("Butir pilihan wajib memiliki minimal dua opsi.");
    }
    Ok(())
}

fn hash_json(value: &Value) -> String {
    let mut hasher = Sha256::new();
    hasher.update(value.to_string().as_bytes());
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
) -> axum::response::Response {
    (status, Json(ApiError { code, message })).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn be_cbt_04_question_types_and_options_are_validated() {
        assert!(valid_question_type("essay"));
        assert!(!valid_question_type("unknown"));
        assert!(validate_options("essay", None).is_ok());
        assert!(validate_options("single_choice", None).is_err());
    }

    #[test]
    fn be_cbt_04_key_hash_is_stable_without_exposing_key() {
        let key = serde_json::json!({ "correct": ["A"] });
        assert_eq!(hash_json(&key), hash_json(&key));
        assert_ne!(hash_json(&key), key.to_string());
    }

    #[test]
    fn be_cbt_04_media_allowlist_rejects_active_content() {
        assert!(allowed_media_mime("image/png"));
        assert!(!allowed_media_mime("text/html"));
        assert!(!allowed_media_mime("application/javascript"));
    }
}
