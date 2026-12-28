CREATE TABLE cbt_exam_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id uuid NOT NULL UNIQUE REFERENCES cbt_exam_participants(id),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id),
    exam_version_id uuid NOT NULL REFERENCES cbt_exam_versions(id),
    status text NOT NULL CHECK (status IN ('pending', 'active', 'locked', 'submitted', 'auto_submitted', 'forced_submitted')),
    started_at timestamptz NOT NULL,
    deadline_at timestamptz NOT NULL,
    submitted_at timestamptz,
    seed text NOT NULL,
    device_id text NOT NULL,
    extra_minutes integer NOT NULL DEFAULT 0 CHECK (extra_minutes >= 0),
    last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX cbt_active_session_per_participant
    ON cbt_exam_sessions (participant_id)
    WHERE status IN ('active', 'locked');

CREATE INDEX cbt_exam_sessions_student
    ON cbt_exam_sessions (exam_id, status, started_at);

CREATE TABLE cbt_exam_question_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    order_no integer NOT NULL CHECK (order_no > 0),
    package_key text NOT NULL,
    UNIQUE (session_id, order_no),
    UNIQUE (session_id, question_version_id)
);

CREATE TABLE cbt_exam_answers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    answer_json jsonb,
    is_flagged boolean NOT NULL DEFAULT false,
    client_revision integer NOT NULL DEFAULT 0,
    server_revision integer NOT NULL DEFAULT 1,
    answered_at timestamptz,
    accepted_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_id, question_version_id)
);

CREATE INDEX cbt_exam_answers_session
    ON cbt_exam_answers (session_id, question_version_id);

CREATE TABLE cbt_exam_answer_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    operation_id uuid NOT NULL UNIQUE,
    base_revision integer NOT NULL,
    payload_hash text NOT NULL,
    result text NOT NULL CHECK (result IN ('accepted', 'duplicate', 'conflict', 'rejected')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cbt_exam_receipts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL UNIQUE REFERENCES cbt_exam_sessions(id),
    receipt_code text NOT NULL UNIQUE,
    submitted_at timestamptz NOT NULL,
    answer_count integer NOT NULL DEFAULT 0,
    completion_mode text NOT NULL CHECK (completion_mode IN ('manual', 'deadline', 'forced')),
    created_at timestamptz NOT NULL DEFAULT now()
);
