CREATE TABLE cbt_proctor_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_room_id uuid NOT NULL REFERENCES cbt_exam_rooms(id) ON DELETE CASCADE,
    proctor_external_id uuid NOT NULL,
    scope text NOT NULL CHECK (scope IN ('room', 'exam')),
    status text NOT NULL CHECK (status IN ('active', 'revoked')),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_room_id, proctor_external_id)
);

CREATE TABLE cbt_room_presence (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_room_id uuid NOT NULL REFERENCES cbt_exam_rooms(id) ON DELETE CASCADE,
    session_id uuid NOT NULL UNIQUE REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
    connection_state text NOT NULL CHECK (connection_state IN ('connected', 'stale', 'disconnected')),
    progress_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_room_id, session_id)
);

CREATE INDEX cbt_room_presence_live
    ON cbt_room_presence (exam_room_id, connection_state, last_heartbeat_at);

CREATE TABLE cbt_room_events (
    id bigserial PRIMARY KEY,
    exam_room_id uuid NOT NULL REFERENCES cbt_exam_rooms(id) ON DELETE CASCADE,
    sequence_no bigint NOT NULL,
    event_type text NOT NULL,
    public_payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_room_id, sequence_no)
);

CREATE INDEX cbt_room_events_cursor
    ON cbt_room_events (exam_room_id, sequence_no);

CREATE TABLE cbt_exam_violations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES cbt_exam_sessions(id) ON DELETE CASCADE,
    violation_type text NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    meta_redacted jsonb NOT NULL DEFAULT '{}'::jsonb,
    severity text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    review_status text NOT NULL CHECK (review_status IN ('open', 'reviewed', 'dismissed')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_exam_violations_session
    ON cbt_exam_violations (session_id, occurred_at DESC);

CREATE TABLE cbt_proctor_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_room_id uuid NOT NULL REFERENCES cbt_exam_rooms(id) ON DELETE CASCADE,
    session_id uuid REFERENCES cbt_exam_sessions(id) ON DELETE SET NULL,
    actor_external_id uuid NOT NULL,
    action_type text NOT NULL CHECK (action_type IN ('unlock', 'add_time', 'reset', 'force_finish')),
    reason text NOT NULL,
    before_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    after_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    operation_id uuid NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_proctor_actions_room
    ON cbt_proctor_actions (exam_room_id, created_at DESC);
