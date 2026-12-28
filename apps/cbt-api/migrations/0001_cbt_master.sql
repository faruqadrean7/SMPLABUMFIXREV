CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE cbt_sync_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    direction text NOT NULL CHECK (direction IN ('pull', 'push')),
    status text NOT NULL CHECK (status IN ('running', 'succeeded', 'partial', 'failed')),
    source_version text,
    counts_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    error_summary jsonb,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_sync_runs_school_started
    ON cbt_sync_runs (school_id, started_at DESC);

CREATE TABLE cbt_sync_cursors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    entity_type text NOT NULL,
    cursor_value text,
    source_version text,
    last_sync_run_id uuid REFERENCES cbt_sync_runs(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, entity_type)
);

CREATE TABLE cbt_school_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    sync_run_id uuid NOT NULL REFERENCES cbt_sync_runs(id),
    source_version text NOT NULL,
    payload_hash text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, source_version)
);

CREATE TABLE cbt_identity_mappings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    provider text NOT NULL,
    provider_subject text NOT NULL,
    user_external_id uuid NOT NULL,
    active boolean NOT NULL DEFAULT true,
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, provider, provider_subject),
    UNIQUE (school_id, provider, user_external_id)
);

CREATE TABLE cbt_users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    external_id uuid NOT NULL,
    role text NOT NULL CHECK (role IN ('student', 'teacher', 'proctor', 'committee', 'coordinator', 'admin')),
    display_name text NOT NULL,
    active boolean NOT NULL DEFAULT true,
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, external_id)
);

CREATE INDEX cbt_users_active_scope
    ON cbt_users (school_id, role, active);

CREATE TABLE cbt_classes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    external_id uuid NOT NULL,
    name text NOT NULL,
    grade_level text,
    active boolean NOT NULL DEFAULT true,
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, external_id)
);

CREATE TABLE cbt_subjects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    external_id uuid NOT NULL,
    code text,
    name text NOT NULL,
    active boolean NOT NULL DEFAULT true,
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, external_id)
);

CREATE TABLE cbt_teacher_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    teacher_external_id uuid NOT NULL,
    class_external_id uuid NOT NULL,
    subject_external_id uuid NOT NULL,
    period_external_id uuid NOT NULL,
    active boolean NOT NULL DEFAULT true,
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, teacher_external_id, class_external_id, subject_external_id, period_external_id)
);

CREATE INDEX cbt_teacher_assignments_scope
    ON cbt_teacher_assignments (school_id, teacher_external_id, active);

CREATE TABLE cbt_grade_periods (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    external_id uuid NOT NULL,
    semester_external_id uuid,
    name text NOT NULL,
    status text NOT NULL CHECK (status IN ('open', 'closed', 'archived')),
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, external_id)
);

CREATE TABLE cbt_grade_components (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    external_id uuid NOT NULL,
    subject_external_id uuid NOT NULL,
    period_external_id uuid NOT NULL,
    name text NOT NULL,
    locked_at timestamptz,
    source_version text NOT NULL,
    synced_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, external_id)
);

CREATE INDEX cbt_grade_components_scope
    ON cbt_grade_components (school_id, subject_external_id, period_external_id);
