-- Batch 02: identity and media (BACKEND_SCHEMA_API §4.2 Tables 1-2, §4.3 Tables 4, 5, 7).
-- Forward-only. Depends on 0001_extensions_ref.

-- Table 1: users
CREATE TABLE users (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                VARCHAR(255) NOT NULL,
  password_hash        TEXT NOT NULL,
  dob_date             DATE NULL,
  role                 VARCHAR(24) NOT NULL DEFAULT 'MEMBER',
  status               VARCHAR(24) NOT NULL DEFAULT 'UNVERIFIED',
  suspended_until      TIMESTAMPTZ NULL,
  status_reason        VARCHAR(240) NULL,
  email_verified_at    TIMESTAMPTZ NULL,
  tos_accepted_at      TIMESTAMPTZ NOT NULL,
  privacy_accepted_at  TIMESTAMPTZ NOT NULL,
  password_changed_at  TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at           TIMESTAMPTZ NULL,
  hard_purge_at        TIMESTAMPTZ NULL,
  CONSTRAINT ck_users_email_lowercase CHECK (email = LOWER(email)),
  CONSTRAINT ck_users_role CHECK (role IN ('MEMBER', 'COMMUNITY_ADMIN', 'MODERATOR', 'ADMIN')),
  CONSTRAINT ck_users_status
    CHECK (status IN ('UNVERIFIED', 'ACTIVE', 'SUSPENDED', 'BANNED', 'DELETED'))
);

-- One live account per email; a DELETED account no longer blocks re-registration.
CREATE UNIQUE INDEX uq_users_email_active ON users (LOWER(email)) WHERE status <> 'DELETED';
CREATE INDEX idx_users_status_purge ON users (status, hard_purge_at) WHERE hard_purge_at IS NOT NULL;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 2: user_sessions (TRD "auth_sessions"): rotating SHA-256 hashed refresh tokens.
CREATE TABLE user_sessions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_family_id     UUID NOT NULL,
  refresh_token_hash  CHAR(64) NOT NULL,
  device_name         VARCHAR(80) NULL,
  platform            VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN',
  ip_prefix           VARCHAR(45) NULL,
  expires_at          TIMESTAMPTZ NOT NULL,
  last_active_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at          TIMESTAMPTZ NULL,
  revoke_reason       VARCHAR(32) NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_sessions_refresh_token_hash UNIQUE (refresh_token_hash),
  CONSTRAINT ck_user_sessions_refresh_token_hash CHECK (refresh_token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT ck_user_sessions_platform
    CHECK (platform IN ('IOS', 'ANDROID', 'WEB_ADMIN', 'UNKNOWN')),
  CONSTRAINT ck_user_sessions_revoke_reason CHECK (
    revoke_reason IS NULL
    OR revoke_reason IN ('ROTATED', 'LOGOUT', 'PASSWORD_RESET', 'TOKEN_REUSE', 'SUSPENDED', 'DELETED')
  )
);

CREATE INDEX idx_sessions_user_active ON user_sessions (user_id, expires_at) WHERE revoked_at IS NULL;
CREATE INDEX idx_sessions_family ON user_sessions (token_family_id);

-- Table 4: media_assets (Cloudflare R2 upload registry)
CREATE TABLE media_assets (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose        VARCHAR(24) NOT NULL,
  object_key     VARCHAR(255) NOT NULL,
  public_url     VARCHAR(512) NOT NULL,
  mime_type      VARCHAR(32) NOT NULL,
  byte_size      INTEGER NOT NULL,
  width          SMALLINT NULL,
  height         SMALLINT NULL,
  exif_stripped  BOOLEAN NOT NULL DEFAULT FALSE,
  status         VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at   TIMESTAMPTZ NULL,
  CONSTRAINT uq_media_assets_object_key UNIQUE (object_key),
  CONSTRAINT ck_media_assets_purpose
    CHECK (purpose IN ('AVATAR', 'ACTIVITY_COVER', 'COMMUNITY_COVER', 'REPORT_EVIDENCE')),
  CONSTRAINT ck_media_assets_mime_type
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT ck_media_assets_byte_size CHECK (byte_size > 0 AND byte_size <= 5242880),
  CONSTRAINT ck_media_assets_width CHECK (width IS NULL OR width > 0),
  CONSTRAINT ck_media_assets_height CHECK (height IS NULL OR height > 0),
  CONSTRAINT ck_media_assets_status CHECK (status IN ('PENDING', 'ACTIVE', 'ORPHANED', 'PURGED')),
  -- An asset may only go live after EXIF/GPS metadata has been stripped (TRD §14.5).
  CONSTRAINT ck_media_assets_active_requires_exif_stripped
    CHECK (status <> 'ACTIVE' OR exif_stripped)
);

CREATE INDEX idx_media_owner_status ON media_assets (owner_user_id, status);
CREATE INDEX idx_media_pending_cleanup ON media_assets (created_at) WHERE status = 'PENDING';

-- Table 5: user_profiles (1:1 with users, PK = FK)
CREATE TABLE user_profiles (
  user_id                   UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  display_name              VARCHAR(40) NOT NULL,
  bio                       VARCHAR(180) NULL,
  avatar_asset_id           UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  neighborhood_id           UUID NULL REFERENCES neighborhoods (id) ON DELETE RESTRICT,
  discovery_radius_km       SMALLINT NOT NULL DEFAULT 5,
  preferred_group_size      VARCHAR(20) NOT NULL DEFAULT 'ANY',
  comfort_tags              TEXT[] NOT NULL DEFAULT '{}',
  availability_slots        TEXT[] NOT NULL DEFAULT '{}',
  profile_visibility        VARCHAR(24) NOT NULL DEFAULT 'CITY_MEMBERS',
  lifetime_joins_count      INTEGER NOT NULL DEFAULT 0,
  hosted_completed_count    INTEGER NOT NULL DEFAULT 0,
  attended_count            INTEGER NOT NULL DEFAULT 0,
  late_cancel_count_30d     SMALLINT NOT NULL DEFAULT 0,
  hosting_restricted_until  TIMESTAMPTZ NULL,
  onboarding_completed_at   TIMESTAMPTZ NULL,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_user_profiles_display_name CHECK (char_length(trim(display_name)) >= 2),
  CONSTRAINT ck_user_profiles_discovery_radius CHECK (discovery_radius_km IN (2, 5, 10, 20)),
  CONSTRAINT ck_user_profiles_preferred_group_size
    CHECK (preferred_group_size IN ('ANY', 'SMALL_2_4', 'MEDIUM_5_10', 'LARGE_10_PLUS')),
  CONSTRAINT ck_user_profiles_comfort_tags CHECK (
    comfort_tags <@ ARRAY['beginner_friendly', 'alcohol_free', 'pet_friendly', 'early_morning']::TEXT[]
  ),
  CONSTRAINT ck_user_profiles_availability_slots CHECK (
    availability_slots <@ ARRAY[
      'weekday_mornings', 'weekday_evenings', 'weekend_mornings', 'weekend_evenings'
    ]::TEXT[]
  ),
  CONSTRAINT ck_user_profiles_visibility
    CHECK (profile_visibility IN ('CITY_MEMBERS', 'SHARED_CONTEXT_ONLY')),
  CONSTRAINT ck_user_profiles_counters_non_negative CHECK (
    lifetime_joins_count >= 0
    AND hosted_completed_count >= 0
    AND attended_count >= 0
    AND late_cancel_count_30d >= 0
  )
);

CREATE INDEX idx_profiles_neighborhood
  ON user_profiles (neighborhood_id) WHERE onboarding_completed_at IS NOT NULL;
CREATE INDEX idx_profiles_comfort_tags_gin ON user_profiles USING GIN (comfort_tags);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 7: user_interests
CREATE TABLE user_interests (
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  interest_id  UUID NOT NULL REFERENCES interests (id) ON DELETE RESTRICT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, interest_id)
);

CREATE INDEX idx_user_interests_interest ON user_interests (interest_id);
