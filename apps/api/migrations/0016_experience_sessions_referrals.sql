-- Batch 16: Paid Experience scheduled sessions, Razorpay signature storage, and Referral Rewards.

CREATE TABLE experience_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id  UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  title        VARCHAR(100) NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 100),
  start_time   TIMESTAMPTZ NOT NULL,
  end_time     TIMESTAMPTZ NOT NULL,
  capacity     SMALLINT NOT NULL CHECK (capacity BETWEEN 2 AND 100),
  booked_count SMALLINT NOT NULL DEFAULT 0 CHECK (booked_count >= 0 AND booked_count <= capacity),
  price_inr    INTEGER NOT NULL CHECK (price_inr >= 0),
  status       VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED'
    CHECK (status IN ('SCHEDULED', 'FULL', 'COMPLETED', 'CANCELLED')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_experience_sessions_time CHECK (end_time > start_time)
);

CREATE INDEX idx_experience_sessions_activity
  ON experience_sessions (activity_id, start_time ASC);

CREATE TRIGGER trg_experience_sessions_updated_at
  BEFORE UPDATE ON experience_sessions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE experience_bookings
  ADD COLUMN IF NOT EXISTS session_id UUID NULL REFERENCES experience_sessions (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS provider_signature VARCHAR(160) NULL;

CREATE TABLE referral_rewards (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invite_redemption_id UUID NULL REFERENCES friend_invite_redemptions (id) ON DELETE SET NULL,
  reward_title         VARCHAR(120) NOT NULL,
  reward_type          VARCHAR(24) NOT NULL
    CHECK (reward_type IN ('CREDIT_INR', 'HOST_FEE_WAIVER', 'BADGE')),
  amount_inr           INTEGER NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
  status               VARCHAR(20) NOT NULL DEFAULT 'EARNED'
    CHECK (status IN ('PENDING', 'EARNED', 'REDEEMED')),
  earned_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  redeemed_at          TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_referral_rewards_user
  ON referral_rewards (user_id, created_at DESC);
