-- Phase 3 & Group-16 Ops 0011: Paid Experiences & Bookings/Payouts,
-- Star Ratings/Reviews/Kudos, Identity/Host KYC Verification, Admin Announcements & Settings.
-- Forward-only migration.

-- 1. Paid Experiences & Review Aggregates on activities and user_profiles.
ALTER TABLE activities DROP CONSTRAINT ck_activities_cost_type;
ALTER TABLE activities
  ADD CONSTRAINT ck_activities_cost_type
    CHECK (cost_type IN ('FREE', 'SHARED_VENUE', 'PAID_EXPERIENCE'));

ALTER TABLE activities DROP CONSTRAINT ck_activities_cost_amount;
ALTER TABLE activities
  ADD CONSTRAINT ck_activities_cost_amount
    CHECK (cost_amount_inr IS NULL OR (cost_amount_inr >= 1 AND cost_amount_inr <= 50000));

ALTER TABLE activities
  ADD COLUMN is_paid_experience BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN platform_fee_bps SMALLINT NOT NULL DEFAULT 500
    CONSTRAINT ck_activities_platform_fee_bps CHECK (platform_fee_bps BETWEEN 0 AND 2500),
  ADD COLUMN refund_policy VARCHAR(32) NOT NULL DEFAULT 'FLEXIBLE_24H'
    CONSTRAINT ck_activities_refund_policy CHECK (refund_policy IN ('FLEXIBLE_24H', 'MODERATE_12H', 'STRICT', 'NONE')),
  ADD COLUMN rating_avg NUMERIC(3, 2) NULL,
  ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0
    CONSTRAINT ck_activities_review_count CHECK (review_count >= 0);

ALTER TABLE user_profiles
  ADD COLUMN is_verified_identity BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN verified_host_badge BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN rating_avg NUMERIC(3, 2) NULL,
  ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0
    CONSTRAINT ck_user_profiles_review_count CHECK (review_count >= 0);

-- 2. Identity & Host Verification (KYC / Trust Badge Queue).
CREATE TABLE user_verifications (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  verification_type    VARCHAR(32) NOT NULL DEFAULT 'IDENTITY_KYC'
    CHECK (verification_type IN ('IDENTITY_KYC', 'HOST_VERIFICATION')),
  status               VARCHAR(24) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  document_type        VARCHAR(32) NOT NULL
    CHECK (document_type IN ('AADHAAR_MASKED', 'PAN', 'PASSPORT', 'DRIVING_LICENSE')),
  document_last4       VARCHAR(8) NOT NULL,
  document_asset_id    UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  selfie_asset_id      UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  notes                VARCHAR(500) NULL,
  rejection_reason     VARCHAR(300) NULL,
  reviewed_by_admin_id UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  submitted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at          TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_verifications_queue
  ON user_verifications (status, submitted_at DESC);
CREATE INDEX idx_user_verifications_user
  ON user_verifications (user_id, created_at DESC);
CREATE TRIGGER trg_user_verifications_updated_at
  BEFORE UPDATE ON user_verifications
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Host Payout Accounts, Paid Experience Bookings & Host Payouts.
CREATE TABLE host_payout_accounts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_user_id        UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  method              VARCHAR(24) NOT NULL DEFAULT 'UPI' CHECK (method IN ('UPI', 'BANK_ACCOUNT')),
  upi_id              VARCHAR(100) NULL,
  bank_account_last4  VARCHAR(8) NULL,
  bank_ifsc           VARCHAR(20) NULL,
  account_holder_name VARCHAR(120) NOT NULL,
  is_verified         BOOLEAN NOT NULL DEFAULT FALSE,
  is_default          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_host_payout_method_fields CHECK (
    (method = 'UPI' AND upi_id IS NOT NULL)
    OR (method = 'BANK_ACCOUNT' AND bank_account_last4 IS NOT NULL AND bank_ifsc IS NOT NULL)
  )
);

CREATE INDEX idx_host_payout_accounts_host ON host_payout_accounts (host_user_id);
CREATE TRIGGER trg_host_payout_accounts_updated_at
  BEFORE UPDATE ON host_payout_accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE experience_bookings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id         UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  seats               SMALLINT NOT NULL DEFAULT 1 CHECK (seats BETWEEN 1 AND 10),
  unit_amount_inr     INTEGER NOT NULL CHECK (unit_amount_inr >= 0),
  subtotal_inr        INTEGER NOT NULL CHECK (subtotal_inr >= 0),
  platform_fee_inr    INTEGER NOT NULL CHECK (platform_fee_inr >= 0),
  total_amount_inr    INTEGER NOT NULL CHECK (total_amount_inr >= 0),
  currency            VARCHAR(8) NOT NULL DEFAULT 'INR',
  payment_provider    VARCHAR(24) NOT NULL DEFAULT 'RAZORPAY'
    CHECK (payment_provider IN ('RAZORPAY', 'UPI_INTENT', 'FREE')),
  payment_method      VARCHAR(24) NOT NULL DEFAULT 'UPI'
    CHECK (payment_method IN ('UPI', 'CARD', 'NETBANKING', 'WALLET', 'FREE')),
  provider_order_id   VARCHAR(120) NULL,
  provider_payment_id VARCHAR(120) NULL,
  status              VARCHAR(24) NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'FAILED', 'REFUND_REQUESTED', 'REFUNDED', 'CANCELLED')),
  booking_code        VARCHAR(20) NOT NULL UNIQUE,
  refund_reason       VARCHAR(300) NULL,
  refund_amount_inr   INTEGER NULL CHECK (refund_amount_inr IS NULL OR refund_amount_inr >= 0),
  paid_at             TIMESTAMPTZ NULL,
  refunded_at         TIMESTAMPTZ NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_experience_bookings_user ON experience_bookings (user_id, created_at DESC);
CREATE INDEX idx_experience_bookings_activity ON experience_bookings (activity_id, status);
CREATE TRIGGER trg_experience_bookings_updated_at
  BEFORE UPDATE ON experience_bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE host_payouts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  payout_account_id UUID NULL REFERENCES host_payout_accounts (id) ON DELETE SET NULL,
  gross_amount_inr  INTEGER NOT NULL CHECK (gross_amount_inr >= 0),
  platform_fee_inr  INTEGER NOT NULL CHECK (platform_fee_inr >= 0),
  net_amount_inr    INTEGER NOT NULL CHECK (net_amount_inr >= 0),
  status            VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PROCESSING', 'SETTLED', 'FAILED')),
  reference_utr     VARCHAR(80) NULL,
  period_start      TIMESTAMPTZ NULL,
  period_end        TIMESTAMPTZ NULL,
  settled_at        TIMESTAMPTZ NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_host_payouts_host ON host_payouts (host_user_id, created_at DESC);

-- 4. Star Ratings, Written Reviews & Group Kudos.
CREATE TABLE activity_reviews (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id       UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  reviewer_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  host_user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  rating            SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment           VARCHAR(600) NULL,
  kudos_tags        TEXT[] NOT NULL DEFAULT '{}',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'VISIBLE'
    CHECK (moderation_status IN ('VISIBLE', 'FLAGGED', 'REMOVED')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_activity_reviews_user UNIQUE (activity_id, reviewer_user_id)
);

CREATE INDEX idx_activity_reviews_host ON activity_reviews (host_user_id, created_at DESC)
  WHERE moderation_status = 'VISIBLE';
CREATE INDEX idx_activity_reviews_activity ON activity_reviews (activity_id, created_at DESC)
  WHERE moderation_status = 'VISIBLE';
CREATE TRIGGER trg_activity_reviews_updated_at
  BEFORE UPDATE ON activity_reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE group_kudos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id  UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  to_user_id   UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  badge        VARCHAR(40) NOT NULL
    CHECK (badge IN ('GREAT_HOST', 'WARM_WELCOME', 'PUNCTUAL', 'GREAT_CONVERSATION', 'SAFE_ORGANIZER')),
  note         VARCHAR(200) NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_group_kudos_distinct_users CHECK (from_user_id <> to_user_id),
  CONSTRAINT uq_group_kudos_once UNIQUE (activity_id, from_user_id, to_user_id, badge)
);

CREATE INDEX idx_group_kudos_recipient ON group_kudos (to_user_id, created_at DESC);

-- 5. Group-16 Admin Console: Broadcast Announcements & System Settings.
CREATE TABLE platform_announcements (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id    UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  title            VARCHAR(120) NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  body             VARCHAR(500) NOT NULL CHECK (char_length(trim(body)) BETWEEN 5 AND 500),
  target_audience  VARCHAR(32) NOT NULL DEFAULT 'ALL'
    CHECK (target_audience IN ('ALL', 'HOSTS', 'PUNE_EAST', 'PUNE_WEST', 'NEW_USERS')),
  deep_link_path   VARCHAR(160) NULL,
  recipients_count INTEGER NOT NULL DEFAULT 0 CHECK (recipients_count >= 0),
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE platform_system_settings (
  key                 VARCHAR(64) PRIMARY KEY,
  value_json          JSONB NOT NULL,
  description         VARCHAR(240) NULL,
  updated_by_admin_id UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_system_settings (key, value_json, description) VALUES
  ('platform_fee_bps', '500'::jsonb, 'Default platform service fee in basis points for Paid Experiences (500 = 5%).'),
  ('max_group_capacity', '50'::jsonb, 'Maximum allowed participant cap per Pune activity.'),
  ('spontaneous_default_minutes', '90'::jsonb, 'Default expiration duration in minutes for I''m Free signals.'),
  ('require_verified_host_for_paid', 'false'::jsonb, 'Require approved host verification before publishing paid experiences.'),
  ('maintenance_mode', 'false'::jsonb, 'Read-only platform maintenance notice banner flag.')
ON CONFLICT (key) DO NOTHING;
