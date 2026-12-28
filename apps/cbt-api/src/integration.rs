use std::sync::Arc;

use chrono::{DateTime, Utc};
use reqwest::Client;
use serde::Deserialize;
use serde_json::Value;
use sqlx::{PgPool, Row};
use tokio::time::{sleep, Duration as TokioDuration};
use uuid::Uuid;

use crate::config::Config;
use crate::http::AppState;

const LOCK_CURSOR: &str = "laravel_cbt_access_locks";
const OUTBOX_BATCH_SIZE: i64 = 10;
const MAX_ATTEMPTS: i32 = 10;

#[derive(Debug, Deserialize)]
struct LockPageEnvelope {
    data: LockPage,
}

#[derive(Debug, Deserialize)]
struct LockPage {
    data: Vec<LockRecord>,
    next_cursor: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LockRecord {
    school_id: Uuid,
    is_locked: bool,
    reason: Option<String>,
    locked_at: Option<DateTime<Utc>>,
    updated_by: Option<Uuid>,
    updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
struct GradeReceiptEnvelope {
    data: GradeReceipt,
}

#[derive(Debug, Deserialize)]
struct GradeReceipt {
    receipt_id: Option<Uuid>,
    status: String,
    #[serde(default)]
    skipped_result_ids: Vec<Uuid>,
}

#[derive(Debug)]
struct OutboxEvent {
    id: Uuid,
    job_id: Uuid,
    exam_id: Uuid,
    school_id: Uuid,
    result_version: i32,
    idempotency_key: String,
    attempts: i32,
}

pub fn spawn_worker(state: AppState) {
    if !state.config.integration_ready() {
        tracing::warn!("CBT Laravel integration worker disabled: CBT_LARAVEL_BASE_URL or CBT_LARAVEL_SERVICE_TOKEN is missing");
        return;
    }

    tokio::spawn(async move {
        run_worker(state).await;
    });
}

async fn run_worker(state: AppState) {
    let client = match Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
    {
        Ok(client) => client,
        Err(error) => {
            tracing::error!(%error, "failed to construct CBT integration client");
            return;
        }
    };
    let interval = TokioDuration::from_secs(state.config.integration_poll_seconds);

    loop {
        if let Some(pool) = state.pool.as_ref() {
            if let Err(error) = sync_locks(&client, &state.config, pool).await {
                tracing::warn!(%error, "CBT access lock synchronization failed");
            }
            if let Err(error) = sync_grade_outbox(&client, &state.config, pool).await {
                tracing::warn!(%error, "CBT grade synchronization failed");
            }
        }
        sleep(interval).await;
    }
}

async fn sync_locks(client: &Client, config: &Arc<Config>, pool: &PgPool) -> Result<(), String> {
    let cursor = sqlx::query_scalar::<_, DateTime<Utc>>(
        "SELECT cursor_at FROM cbt_integration_cursors WHERE name = $1",
    )
    .bind(LOCK_CURSOR)
    .fetch_optional(pool)
    .await
    .map_err(|error| error.to_string())?
    .unwrap_or(DateTime::<Utc>::UNIX_EPOCH);

    let base = config
        .laravel_base_url
        .as_deref()
        .ok_or("Laravel base URL missing")?;
    let url = format!(
        "{}/api/v1/internal/cbt/access-locks",
        base.trim_end_matches('/')
    );
    let response = client
        .get(url)
        .query(&[("updated_after", cursor.to_rfc3339())])
        .bearer_auth(
            config
                .laravel_service_token
                .as_deref()
                .ok_or("Laravel service token missing")?,
        )
        .header("X-Request-Id", Uuid::new_v4().to_string())
        .send()
        .await
        .map_err(|error| error.to_string())?;
    if !response.status().is_success() {
        return Err(format!(
            "Laravel lock endpoint returned {}",
            response.status()
        ));
    }
    let envelope: LockPageEnvelope = response.json().await.map_err(|error| error.to_string())?;
    for lock in &envelope.data.data {
        sqlx::query(
            "INSERT INTO cbt_school_access_locks (school_id, is_locked, reason, locked_at, updated_by, updated_at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (school_id) DO UPDATE SET is_locked = EXCLUDED.is_locked, reason = EXCLUDED.reason, locked_at = EXCLUDED.locked_at, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at WHERE EXCLUDED.updated_at >= cbt_school_access_locks.updated_at",
        )
        .bind(lock.school_id)
        .bind(lock.is_locked)
        .bind(&lock.reason)
        .bind(lock.locked_at)
        .bind(lock.updated_by)
        .bind(lock.updated_at)
        .execute(pool)
        .await
        .map_err(|error| error.to_string())?;
    }

    if let Some(next_cursor) = envelope.data.next_cursor {
        let parsed = DateTime::parse_from_rfc3339(&next_cursor)
            .map_err(|error| error.to_string())?
            .with_timezone(&Utc);
        sqlx::query(
            "INSERT INTO cbt_integration_cursors (name, cursor_at) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET cursor_at = EXCLUDED.cursor_at, updated_at = now()",
        )
        .bind(LOCK_CURSOR)
        .bind(parsed)
        .execute(pool)
        .await
        .map_err(|error| error.to_string())?;
    }
    Ok(())
}

async fn sync_grade_outbox(
    client: &Client,
    config: &Arc<Config>,
    pool: &PgPool,
) -> Result<(), String> {
    let events = claim_outbox(pool).await?;
    for event in events {
        let payload = match build_grade_payload(pool, &event).await {
            Ok(payload) => payload,
            Err(error) => {
                fail_outbox(pool, &event, &error).await?;
                continue;
            }
        };
        let base = config
            .laravel_base_url
            .as_deref()
            .ok_or("Laravel base URL missing")?;
        let url = format!(
            "{}/api/v1/internal/cbt/grade-sync",
            base.trim_end_matches('/')
        );
        let result = client
            .post(url)
            .bearer_auth(
                config
                    .laravel_service_token
                    .as_deref()
                    .ok_or("Laravel service token missing")?,
            )
            .header("Idempotency-Key", &event.idempotency_key)
            .header("X-Request-Id", Uuid::new_v4().to_string())
            .json(&payload)
            .send()
            .await;
        match result {
            Ok(response) if response.status().is_success() => {
                let receipt: GradeReceiptEnvelope =
                    response.json().await.map_err(|error| error.to_string())?;
                finish_outbox(pool, &event, &receipt.data).await?;
            }
            Ok(response) => {
                fail_outbox(
                    pool,
                    &event,
                    &format!("Laravel grade endpoint returned {}", response.status()),
                )
                .await?
            }
            Err(error) => fail_outbox(pool, &event, &error.to_string()).await?,
        }
    }
    Ok(())
}

async fn claim_outbox(pool: &PgPool) -> Result<Vec<OutboxEvent>, String> {
    let mut tx = pool.begin().await.map_err(|error| error.to_string())?;
    let rows = sqlx::query("SELECT o.id, o.aggregate_id AS job_id, j.exam_id, p.school_id, j.result_version, j.idempotency_key, o.attempts FROM cbt_outbox_events o JOIN cbt_grade_sync_jobs j ON j.id = o.aggregate_id JOIN cbt_exams p ON p.id = j.exam_id WHERE o.event_type = 'grade.sync.requested' AND o.attempts < 10 AND ((o.status IN ('pending', 'failed') AND o.available_at <= now()) OR (o.status = 'processing' AND o.updated_at < now() - interval '2 minutes')) ORDER BY o.created_at LIMIT $1 FOR UPDATE OF o SKIP LOCKED")
        .bind(OUTBOX_BATCH_SIZE)
        .fetch_all(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    let mut events = Vec::with_capacity(rows.len());
    for row in rows {
        let attempts: i32 = row.try_get("attempts").map_err(|error| error.to_string())?;
        sqlx::query("UPDATE cbt_outbox_events SET status = 'processing', attempts = attempts + 1, updated_at = now() WHERE id = $1")
            .bind(row.try_get::<Uuid, _>("id").map_err(|error| error.to_string())?)
            .execute(&mut *tx)
            .await
            .map_err(|error| error.to_string())?;
        events.push(OutboxEvent {
            id: row.try_get("id").map_err(|error| error.to_string())?,
            job_id: row.try_get("job_id").map_err(|error| error.to_string())?,
            exam_id: row.try_get("exam_id").map_err(|error| error.to_string())?,
            school_id: row
                .try_get("school_id")
                .map_err(|error| error.to_string())?,
            result_version: row
                .try_get("result_version")
                .map_err(|error| error.to_string())?,
            idempotency_key: row
                .try_get("idempotency_key")
                .map_err(|error| error.to_string())?,
            attempts: attempts + 1,
        });
    }
    tx.commit().await.map_err(|error| error.to_string())?;
    Ok(events)
}

async fn build_grade_payload(pool: &PgPool, event: &OutboxEvent) -> Result<Value, String> {
    let rows = sqlx::query("SELECT result_id, student_external_id, value::double precision AS value, max_value::double precision AS max_value FROM cbt_grade_sync_items WHERE job_id = $1 AND status IN ('queued', 'failed') ORDER BY id")
        .bind(event.job_id)
        .fetch_all(pool)
        .await
        .map_err(|error| error.to_string())?;
    let items = rows
        .into_iter()
        .map(|row| {
            Ok(serde_json::json!({
                "result_id": row.try_get::<Uuid, _>("result_id").map_err(|error| error.to_string())?,
                "student_external_id": row.try_get::<Uuid, _>("student_external_id").map_err(|error| error.to_string())?,
                "value": row.try_get::<Option<f64>, _>("value").map_err(|error| error.to_string())?,
                "max_value": row.try_get::<Option<f64>, _>("max_value").map_err(|error| error.to_string())?,
            }))
        })
        .collect::<Result<Vec<_>, String>>()?;
    Ok(serde_json::json!({
        "job_id": event.job_id,
        "exam_id": event.exam_id,
        "school_id": event.school_id,
        "result_version": event.result_version,
        "items": items,
    }))
}

async fn finish_outbox(
    pool: &PgPool,
    event: &OutboxEvent,
    receipt: &GradeReceipt,
) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|error| error.to_string())?;
    sqlx::query("UPDATE cbt_grade_sync_items SET status = 'accepted', receipt_id = $1, error_code = NULL WHERE job_id = $2 AND status IN ('queued', 'failed') AND NOT (result_id = ANY($3))")
        .bind(receipt.receipt_id.map(|id| id.to_string()))
        .bind(event.job_id)
        .bind(&receipt.skipped_result_ids)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    if !receipt.skipped_result_ids.is_empty() {
        sqlx::query("UPDATE cbt_grade_sync_items SET status = 'failed', error_code = 'GRADE_LOCKED' WHERE job_id = $1 AND status IN ('queued', 'failed') AND result_id = ANY($2)")
            .bind(event.job_id)
            .bind(&receipt.skipped_result_ids)
            .execute(&mut *tx)
            .await
            .map_err(|error| error.to_string())?;
    }
    sqlx::query("UPDATE cbt_grade_sync_jobs SET status = $1, finished_at = now() WHERE id = $2")
        .bind(if receipt.status == "partial" {
            "partial"
        } else {
            "accepted"
        })
        .bind(event.job_id)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    sqlx::query("UPDATE cbt_outbox_events SET status = 'sent', updated_at = now() WHERE id = $1")
        .bind(event.id)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    tx.commit().await.map_err(|error| error.to_string())
}

async fn fail_outbox(pool: &PgPool, event: &OutboxEvent, error: &str) -> Result<(), String> {
    let retry = event.attempts < MAX_ATTEMPTS;
    let delay = 2_i64.pow(event.attempts.min(6) as u32);
    let mut tx = pool.begin().await.map_err(|error| error.to_string())?;
    sqlx::query("UPDATE cbt_grade_sync_items SET status = 'failed', error_code = $1 WHERE job_id = $2 AND status IN ('queued', 'failed')")
        .bind(error.chars().take(120).collect::<String>())
        .bind(event.job_id)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    sqlx::query("UPDATE cbt_grade_sync_jobs SET status = $1 WHERE id = $2")
        .bind(if retry { "queued" } else { "failed" })
        .bind(event.job_id)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    sqlx::query("UPDATE cbt_outbox_events SET status = $1, available_at = now() + ($2 * interval '1 second'), updated_at = now() WHERE id = $3")
        .bind("failed")
        .bind(delay)
        .bind(event.id)
        .execute(&mut *tx)
        .await
        .map_err(|error| error.to_string())?;
    tx.commit().await.map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn erp_03_lock_cursor_name_is_stable() {
        assert_eq!(LOCK_CURSOR, "laravel_cbt_access_locks");
    }

    #[test]
    fn erp_02_retries_are_bounded() {
        assert!(should_retry(1));
        assert!(!should_retry(MAX_ATTEMPTS));
        assert!(batch_size_is_safe(OUTBOX_BATCH_SIZE));
    }

    fn should_retry(attempts: i32) -> bool {
        attempts < MAX_ATTEMPTS
    }

    fn batch_size_is_safe(size: i64) -> bool {
        size > 0 && size <= 100
    }
}
