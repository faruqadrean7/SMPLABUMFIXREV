CREATE TABLE cbt_school_access_locks (
    school_id uuid PRIMARY KEY,
    is_locked boolean NOT NULL DEFAULT false,
    reason text,
    locked_at timestamptz,
    updated_by uuid,
    updated_at timestamptz NOT NULL DEFAULT now()
);
