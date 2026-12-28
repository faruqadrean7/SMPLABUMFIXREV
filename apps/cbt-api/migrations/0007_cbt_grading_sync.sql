CREATE TABLE cbt_grading_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id) ON DELETE CASCADE,
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    assigned_to uuid,
    status text NOT NULL CHECK (status IN ('pending', 'in_progress', 'graded', 'returned')),
    rubric_version integer NOT NULL DEFAULT 1,
    expected_version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_id, question_version_id)
);

CREATE INDEX cbt_grading_tasks_assignee
    ON cbt_grading_tasks (exam_id, assigned_to, status);

CREATE TABLE cbt_grades (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    question_version_id uuid NOT NULL REFERENCES cbt_question_versions(id),
    raw_score numeric(8, 3) NOT NULL CHECK (raw_score >= 0),
    max_score numeric(8, 3) NOT NULL CHECK (max_score > 0),
    source text NOT NULL CHECK (source IN ('objective', 'manual', 'adjustment')),
    grader_id uuid,
    comment text,
    revision integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_grades_session
    ON cbt_grades (session_id, question_version_id, revision DESC);

CREATE TABLE cbt_exam_results (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL UNIQUE REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    exam_id uuid NOT NULL REFERENCES cbt_exams(id),
    objective_score numeric(8, 3) NOT NULL DEFAULT 0,
    essay_score numeric(8, 3),
    final_score numeric(8, 3),
    result_version integer NOT NULL DEFAULT 1,
    status text NOT NULL CHECK (status IN ('pending_grading', 'ready_for_review', 'approved', 'queued', 'accepted', 'needs_action')),
    calculated_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_exam_results_exam_status
    ON cbt_exam_results (exam_id, status);

CREATE TABLE cbt_result_approvals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id) ON DELETE CASCADE,
    result_id uuid NOT NULL REFERENCES cbt_exam_results(id) ON DELETE CASCADE,
    approver_id uuid NOT NULL,
    decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
    reason text,
    result_version integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cbt_grade_sync_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id uuid NOT NULL REFERENCES cbt_exams(id),
    result_version integer NOT NULL,
    target text NOT NULL DEFAULT 'laravel_gradebook',
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'accepted', 'partial', 'failed')),
    idempotency_key text NOT NULL UNIQUE,
    attempts integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
);

CREATE TABLE cbt_grade_sync_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id uuid NOT NULL REFERENCES cbt_grade_sync_jobs(id) ON DELETE CASCADE,
    result_id uuid NOT NULL REFERENCES cbt_exam_results(id),
    student_external_id uuid NOT NULL,
    component_external_id uuid,
    value numeric(8, 3),
    max_value numeric(8, 3),
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'accepted', 'failed')),
    receipt_id text,
    error_code text,
    UNIQUE (job_id, result_id)
);

CREATE TABLE cbt_outbox_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type text NOT NULL,
    aggregate_type text NOT NULL,
    aggregate_id uuid NOT NULL,
    payload_json jsonb NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
    available_at timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_outbox_ready
    ON cbt_outbox_events (status, available_at);
