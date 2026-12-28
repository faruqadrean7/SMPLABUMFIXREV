-- Lookup index for the transaction/advisory-lock guarded insert in grading.rs.
-- It is deliberately non-unique so upgrading a database with historical
-- duplicate operational events never fails or deletes evidence.
CREATE INDEX cbt_outbox_grade_sync_lookup
    ON cbt_outbox_events (event_type, aggregate_id)
    WHERE event_type = 'grade.sync.requested';
