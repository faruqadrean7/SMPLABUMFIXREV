CREATE TABLE cbt_exams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    created_by uuid NOT NULL,
    title text NOT NULL,
    exam_type text NOT NULL CHECK (exam_type IN ('daily', 'midterm', 'final', 'tryout', 'assessment')),
    subject_external_id uuid NOT NULL,
    grade_period_external_id uuid,
    duration_min integer NOT NULL CHECK (duration_min BETWEEN 1 AND 600),
    start_at timestamptz NOT NULL,
    end_at timestamptz NOT NULL,
    passing_grade numeric(8, 3),
    status text NOT NULL CHECK (status IN ('draft', 'validated', 'published', 'running', 'closed', 'archived', 'cancelled')),
    current_version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (end_at > start_at)
);

CREATE INDEX cbt_exams_scope_schedule
    ON cbt_exams (school_id, start_at, end_at, status);

CREATE TABLE cbt_exam_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id) ON DELETE CASCADE,
    version integer NOT NULL CHECK (version > 0),
    package_hash text,
    settings_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    frozen_at timestamptz,
    frozen_by uuid,
    UNIQUE (exam_id, version)
);

CREATE TABLE cbt_exam_questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_version_id uuid NOT NULL REFERENCES cbt_exam_versions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    package_key text NOT NULL DEFAULT 'A',
    order_no integer NOT NULL CHECK (order_no > 0),
    weight_override numeric(8, 3),
    UNIQUE (exam_version_id, package_key, order_no),
    UNIQUE (exam_version_id, question_version_id, package_key)
);

CREATE TABLE cbt_exam_rooms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id) ON DELETE CASCADE,
    room_external_id uuid NOT NULL,
    room_name text NOT NULL,
    session_no integer NOT NULL CHECK (session_no > 0),
    capacity integer NOT NULL CHECK (capacity > 0),
    status text NOT NULL CHECK (status IN ('prepared', 'open', 'closed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_id, room_external_id),
    UNIQUE (exam_id, room_name, session_no)
);

CREATE TABLE cbt_exam_room_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_room_id uuid NOT NULL REFERENCES cbt_exam_rooms(id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    issued_by uuid NOT NULL,
    revoked_at timestamptz,
    issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_exam_room_tokens_active
    ON cbt_exam_room_tokens (exam_room_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE TABLE cbt_exam_participants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id) ON DELETE CASCADE,
    exam_version_id uuid NOT NULL REFERENCES cbt_exam_versions(id),
    student_external_id uuid NOT NULL,
    class_external_id uuid,
    room_id uuid REFERENCES cbt_exam_rooms(id),
    package_key text NOT NULL DEFAULT 'A',
    accommodation_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_id, student_external_id)
);

CREATE INDEX cbt_exam_participants_room
    ON cbt_exam_participants (exam_id, room_id);
