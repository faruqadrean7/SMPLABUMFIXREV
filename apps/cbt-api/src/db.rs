use sqlx::{postgres::PgPoolOptions, PgPool};

use crate::config::Config;

pub async fn connect(config: &Config) -> Result<Option<PgPool>, sqlx::Error> {
    let Some(database_url) = config.database_url.as_deref() else {
        return Ok(None);
    };

    let pool = PgPoolOptions::new()
        .max_connections(config.database_max_connections)
        .connect_lazy(database_url)?;

    if config.run_migrations {
        sqlx::migrate!("./migrations").run(&pool).await?;
    }

    Ok(Some(pool))
}

pub async fn ping(pool: Option<&PgPool>) -> bool {
    let Some(pool) = pool else {
        return false;
    };

    sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(pool)
        .await
        .is_ok()
}

#[cfg(test)]
mod tests {
    #[test]
    fn be_cbt_02_migration_defines_master_snapshot_tables() {
        let migration = include_str!("../migrations/0001_cbt_master.sql");

        for table in [
            "cbt_sync_runs",
            "cbt_sync_cursors",
            "cbt_school_snapshots",
            "cbt_identity_mappings",
            "cbt_users",
            "cbt_classes",
            "cbt_subjects",
            "cbt_teacher_assignments",
            "cbt_grade_periods",
            "cbt_grade_components",
        ] {
            assert!(
                migration.contains(&format!("CREATE TABLE {table}")),
                "missing migration table {table}"
            );
        }
    }

    #[test]
    fn be_cbt_03_migration_defines_oidc_state_and_session_tables() {
        let migration = include_str!("../migrations/0002_cbt_auth.sql");

        assert!(migration.contains("CREATE TABLE cbt_oidc_states"));
        assert!(migration.contains("CREATE TABLE cbt_auth_sessions"));
        assert!(migration.contains("token_hash text NOT NULL UNIQUE"));
    }

    #[test]
    fn be_cbt_04_migration_defines_question_bank_and_import_tables() {
        let migration = include_str!("../migrations/0003_cbt_question_bank.sql");

        for table in [
            "cbt_question_banks",
            "cbt_questions",
            "cbt_question_versions",
            "cbt_question_options",
            "cbt_question_keys",
            "cbt_question_rubrics",
            "cbt_media",
            "cbt_import_runs",
            "cbt_import_errors",
        ] {
            assert!(migration.contains(&format!("CREATE TABLE {table}")));
        }
        assert!(migration
            .contains("visibility text NOT NULL CHECK (visibility IN ('private', 'published'))"));
    }

    #[test]
    fn be_cbt_05_migration_defines_exam_delivery_tables() {
        let migration = include_str!("../migrations/0004_cbt_exam_delivery.sql");

        for table in [
            "cbt_exams",
            "cbt_exam_versions",
            "cbt_exam_questions",
            "cbt_exam_rooms",
            "cbt_exam_room_tokens",
            "cbt_exam_participants",
        ] {
            assert!(migration.contains(&format!("CREATE TABLE {table}")));
        }
        assert!(migration.contains("token_hash text NOT NULL UNIQUE"));
    }

    #[test]
    fn be_cbt_06_migration_defines_student_session_tables() {
        let migration = include_str!("../migrations/0005_cbt_student_session.sql");

        for table in [
            "cbt_exam_sessions",
            "cbt_exam_question_orders",
            "cbt_exam_answers",
            "cbt_exam_answer_events",
            "cbt_exam_receipts",
        ] {
            assert!(migration.contains(&format!("CREATE TABLE {table}")));
        }
        assert!(migration.contains("operation_id uuid NOT NULL UNIQUE"));
    }

    #[test]
    fn be_cbt_07_migration_defines_proctor_monitoring_tables() {
        let migration = include_str!("../migrations/0006_cbt_proctor_monitoring.sql");

        for table in [
            "cbt_proctor_assignments",
            "cbt_room_presence",
            "cbt_room_events",
            "cbt_exam_violations",
            "cbt_proctor_actions",
        ] {
            assert!(migration.contains(&format!("CREATE TABLE {table}")));
        }
        assert!(migration.contains("operation_id uuid NOT NULL UNIQUE"));
    }

    #[test]
    fn be_cbt_08_migration_defines_grading_and_sync_tables() {
        let migration = include_str!("../migrations/0007_cbt_grading_sync.sql");

        for table in [
            "cbt_grading_tasks",
            "cbt_grades",
            "cbt_exam_results",
            "cbt_result_approvals",
            "cbt_grade_sync_jobs",
            "cbt_grade_sync_items",
            "cbt_outbox_events",
        ] {
            assert!(migration.contains(&format!("CREATE TABLE {table}")));
        }
        assert!(migration.contains("idempotency_key text NOT NULL UNIQUE"));
    }

    #[test]
    fn erp_03_migration_defines_school_access_locks_table() {
        let migration = include_str!("../migrations/0008_cbt_school_access_locks.sql");
        assert!(migration.contains("CREATE TABLE cbt_school_access_locks"));
        assert!(migration.contains("school_id uuid PRIMARY KEY"));
        assert!(migration.contains("is_locked boolean NOT NULL DEFAULT false"));
    }

    #[test]
    fn erp_02_03_migrations_define_integration_cursor_and_outbox_uniqueness() {
        let cursor = include_str!("../migrations/0009_cbt_integration_cursor.sql");
        let outbox = include_str!("../migrations/0010_cbt_outbox_idempotency.sql");
        let recovery = include_str!("../migrations/0011_cbt_outbox_recovery.sql");

        assert!(cursor.contains("CREATE TABLE cbt_integration_cursors"));
        assert!(outbox.contains("cbt_outbox_grade_sync_lookup"));
        assert!(recovery.contains("updated_at"));
    }
}
