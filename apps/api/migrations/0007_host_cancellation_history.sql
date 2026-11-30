-- TASK-023: preserve the timestamps needed for an accurate rolling host-cancellation window.
CREATE TABLE activity_host_cancellations (
  activity_id UUID PRIMARY KEY REFERENCES activities (id) ON DELETE CASCADE,
  host_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_host_cancellations_recent
  ON activity_host_cancellations (host_user_id, created_at DESC);
