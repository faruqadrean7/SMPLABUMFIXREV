ALTER TABLE cbt_outbox_events
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS cbt_outbox_recovery
    ON cbt_outbox_events (status, updated_at, available_at);
