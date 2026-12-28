CREATE TABLE cbt_integration_cursors (
    name text PRIMARY KEY,
    cursor_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
