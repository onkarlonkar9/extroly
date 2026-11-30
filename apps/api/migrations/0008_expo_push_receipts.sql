-- Receipt IDs are returned asynchronously by Expo after dispatching push messages.
-- Keep them with their token so DeviceNotRegistered receipts can disable stale devices.
CREATE TABLE expo_push_receipts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id       VARCHAR(64) NOT NULL,
  push_token_id   UUID NOT NULL REFERENCES push_tokens (id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at    TIMESTAMPTZ NULL
);

ALTER TABLE expo_push_receipts
  ADD CONSTRAINT uq_expo_push_receipts_ticket UNIQUE (ticket_id);

CREATE INDEX idx_expo_push_receipts_pending
  ON expo_push_receipts (created_at) WHERE processed_at IS NULL;
