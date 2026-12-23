-- Batch: safety check-in tracking for "Meet Safely" feature.
-- Users opt into a safety check-in when joining an activity alone.
-- If they don't check in by the deadline, the system escalates.

CREATE TABLE safety_checkins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  activity_id   UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  status        VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  deadline_at   TIMESTAMPTZ NOT NULL,
  checked_in_at TIMESTAMPTZ NULL,
  escalated_at  TIMESTAMPTZ NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_safety_checkins_user_activity UNIQUE (user_id, activity_id),
  CONSTRAINT ck_safety_checkins_status
    CHECK (status IN ('PENDING', 'CHECKED_IN', 'ESCALATED', 'CANCELLED'))
);

CREATE INDEX idx_safety_checkins_pending ON safety_checkins (deadline_at)
  WHERE status = 'PENDING' AND escalated_at IS NULL;
