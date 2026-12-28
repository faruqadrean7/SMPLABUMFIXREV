CREATE TABLE cbt_question_banks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    owner_external_id uuid NOT NULL,
    subject_external_id uuid NOT NULL,
    grade_level text,
    name text NOT NULL,
    status text NOT NULL CHECK (status IN ('draft', 'active', 'archived')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_question_banks_scope
    ON cbt_question_banks (school_id, owner_external_id, subject_external_id, status);

CREATE TABLE cbt_questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bank_id uuid NOT NULL REFERENCES cbt_question_banks(id),
    question_type text NOT NULL CHECK (question_type IN ('single_choice', 'multiple_choice', 'true_false', 'short_answer', 'essay', 'matching')),
    current_version_id uuid,
    status text NOT NULL CHECK (status IN ('draft', 'finalized', 'archived')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_questions_bank_status
    ON cbt_questions (bank_id, status);

CREATE TABLE cbt_question_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id uuid NOT NULL REFERENCES cbt_questions(id),
    version integer NOT NULL CHECK (version > 0),
    body_json jsonb NOT NULL,
    difficulty text,
    cognitive_level text,
    cp_code text,
    weight numeric(8, 3) NOT NULL DEFAULT 1 CHECK (weight > 0),
    status text NOT NULL CHECK (status IN ('draft', 'finalized', 'superseded')),
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (question_id, version)
);

CREATE TABLE cbt_question_options (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    option_key text NOT NULL,
    body_json jsonb NOT NULL,
    sort_order integer NOT NULL CHECK (sort_order >= 0),
    UNIQUE (question_version_id, option_key),
    UNIQUE (question_version_id, sort_order)
);

CREATE TABLE cbt_question_keys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    key_json jsonb NOT NULL,
    key_hash text NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (question_version_id)
);

CREATE TABLE cbt_question_rubrics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    rubric_json jsonb NOT NULL,
    max_score numeric(8, 3) NOT NULL CHECK (max_score > 0),
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (question_version_id)
);

CREATE TABLE cbt_media (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    owner_external_id uuid NOT NULL,
    owner_type text NOT NULL CHECK (owner_type IN ('question', 'question_version', 'rubric')),
    owner_id uuid NOT NULL,
    object_key text NOT NULL UNIQUE,
    mime text NOT NULL,
    size_bytes bigint NOT NULL CHECK (size_bytes > 0),
    checksum_sha256 text NOT NULL,
    visibility text NOT NULL CHECK (visibility IN ('private', 'published')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_media_owner_scope
    ON cbt_media (school_id, owner_type, owner_id);

CREATE TABLE cbt_import_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    actor_external_id uuid NOT NULL,
    filename_hash text NOT NULL,
    source_format text NOT NULL CHECK (source_format IN ('json', 'csv', 'xlsx')),
    status text NOT NULL CHECK (status IN ('validating', 'validated', 'failed', 'committed')),
    summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
);

CREATE INDEX cbt_import_runs_actor
    ON cbt_import_runs (school_id, actor_external_id, created_at DESC);

CREATE TABLE cbt_import_errors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    import_run_id uuid NOT NULL REFERENCES cbt_import_runs(id) ON DELETE CASCADE,
    row_number integer NOT NULL CHECK (row_number > 0),
    field text NOT NULL,
    code text NOT NULL,
    message text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
