-- Phase 2 / Stitch Upgrade 0010: Google OAuth, Spontaneous Mode, Friend Invites & QR,
-- Activity Visibility & Waitlist/Check-in, Saved Collections, Community Posts & Chat.
-- Forward-only migration.

-- 1. Google OAuth accounts (allow OAuth-only users without a password hash).
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

CREATE TABLE auth_oauth_accounts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider         VARCHAR(32) NOT NULL CHECK (provider IN ('GOOGLE')),
  provider_subject VARCHAR(160) NOT NULL,
  email            VARCHAR(255) NOT NULL CHECK (email = lower(email)),
  email_verified   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_oauth_provider_subject UNIQUE (provider, provider_subject),
  CONSTRAINT uq_oauth_user_provider UNIQUE (user_id, provider)
);

CREATE INDEX idx_oauth_accounts_email ON auth_oauth_accounts (email);
CREATE TRIGGER trg_oauth_accounts_updated_at
  BEFORE UPDATE ON auth_oauth_accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. "I'm Free" Spontaneous Availability windows.
CREATE TABLE spontaneous_availabilities (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  neighborhood_id  UUID NOT NULL REFERENCES neighborhoods (id) ON DELETE RESTRICT,
  status           VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'EXPIRED', 'MATCHED', 'CANCELLED')),
  mood_tag         VARCHAR(32) NOT NULL DEFAULT 'coffee'
    CHECK (mood_tag IN ('coffee', 'walk', 'badminton', 'board_games', 'coworking', 'chill')),
  duration_minutes SMALLINT NOT NULL DEFAULT 90
    CHECK (duration_minutes BETWEEN 30 AND 360),
  note             VARCHAR(280) NULL,
  expires_at       TIMESTAMPTZ NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_spontaneous_active_user
  ON spontaneous_availabilities (user_id) WHERE status = 'ACTIVE';
CREATE INDEX idx_spontaneous_feed
  ON spontaneous_availabilities (neighborhood_id, expires_at DESC) WHERE status = 'ACTIVE';
CREATE TRIGGER trg_spontaneous_availabilities_updated_at
  BEFORE UPDATE ON spontaneous_availabilities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. QR Friend Invites, Share Links & Referrals.
CREATE TABLE friend_invites (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  code               VARCHAR(32) NOT NULL UNIQUE,
  invite_type        VARCHAR(24) NOT NULL DEFAULT 'QR_CODE'
    CHECK (invite_type IN ('QR_CODE', 'SHARE_LINK', 'ACTIVITY_INVITE')),
  target_activity_id UUID NULL REFERENCES activities (id) ON DELETE SET NULL,
  max_uses           INTEGER NOT NULL DEFAULT 25 CHECK (max_uses BETWEEN 1 AND 500),
  used_count         INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at         TIMESTAMPTZ NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_friend_invites_inviter ON friend_invites (inviter_user_id, created_at DESC);

CREATE TABLE friend_invite_redemptions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id           UUID NOT NULL REFERENCES friend_invites (id) ON DELETE CASCADE,
  redeemed_by_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_invite_redemption_user UNIQUE (invite_id, redeemed_by_user_id)
);

-- 4. Activity Visibility, Waitlist & Live Check-in Pass.
ALTER TABLE activities
  ADD COLUMN visibility VARCHAR(24) NOT NULL DEFAULT 'PUBLIC'
    CONSTRAINT ck_activities_visibility CHECK (visibility IN ('PUBLIC', 'CONNECTIONS', 'COMMUNITY_ONLY', 'UNLISTED')),
  ADD COLUMN waitlist_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN is_spontaneous BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN waitlist_count INTEGER NOT NULL DEFAULT 0
    CONSTRAINT ck_activities_waitlist_count CHECK (waitlist_count >= 0);

ALTER TABLE activity_participants DROP CONSTRAINT ck_activity_participants_status;
ALTER TABLE activity_participants
  ADD CONSTRAINT ck_activity_participants_status
    CHECK (status IN ('CONFIRMED', 'WAITLISTED', 'LEFT', 'REMOVED'));

ALTER TABLE activity_participants
  ADD COLUMN waitlist_position INTEGER NULL,
  ADD COLUMN checkin_code VARCHAR(12) NULL,
  ADD COLUMN checked_in_at TIMESTAMPTZ NULL,
  ADD COLUMN check_in_method VARCHAR(16) NULL
    CONSTRAINT ck_activity_participants_checkin_method CHECK (check_in_method IS NULL OR check_in_method IN ('CODE', 'QR', 'HOST'));

CREATE INDEX idx_part_waitlist
  ON activity_participants (activity_id, waitlist_position)
  WHERE status = 'WAITLISTED';

-- 5. Saved Collections & Custom Folders.
CREATE TABLE saved_collections (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name        VARCHAR(64) NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 64),
  description VARCHAR(200) NULL,
  cover_icon  VARCHAR(40) NOT NULL DEFAULT 'bookmark',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_saved_collections_user_name UNIQUE (user_id, name)
);

CREATE INDEX idx_saved_collections_user ON saved_collections (user_id, created_at DESC);
CREATE TRIGGER trg_saved_collections_updated_at
  BEFORE UPDATE ON saved_collections
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE saved_collection_items (
  collection_id UUID NOT NULL REFERENCES saved_collections (id) ON DELETE CASCADE,
  activity_id   UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, activity_id)
);

-- 6. Community Posts, Comments & Community Group Chat + Media Attachments.
CREATE TABLE community_posts (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id   UUID NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title          VARCHAR(120) NULL,
  body           VARCHAR(1200) NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 1200),
  is_pinned      BOOLEAN NOT NULL DEFAULT FALSE,
  likes_count    INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count INTEGER NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at     TIMESTAMPTZ NULL
);

CREATE INDEX idx_community_posts_feed
  ON community_posts (community_id, is_pinned DESC, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE TRIGGER trg_community_posts_updated_at
  BEFORE UPDATE ON community_posts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE community_post_likes (
  post_id    UUID NOT NULL REFERENCES community_posts (id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE community_post_comments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id        UUID NOT NULL REFERENCES community_posts (id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body           VARCHAR(600) NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 600),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at     TIMESTAMPTZ NULL
);

CREATE INDEX idx_community_post_comments_post
  ON community_post_comments (post_id, created_at ASC)
  WHERE deleted_at IS NULL;

ALTER TABLE conversations
  ADD COLUMN community_id UUID NULL REFERENCES communities (id) ON DELETE CASCADE;

ALTER TABLE conversations DROP CONSTRAINT ck_conversations_type;
ALTER TABLE conversations
  ADD CONSTRAINT ck_conversations_type
    CHECK (type IN ('ACTIVITY_GROUP', 'DIRECT', 'COMMUNITY'));

ALTER TABLE conversations DROP CONSTRAINT ck_conversations_exclusive_owner;
ALTER TABLE conversations
  ADD CONSTRAINT ck_conversations_exclusive_owner CHECK (
    (type = 'ACTIVITY_GROUP' AND activity_id IS NOT NULL AND direct_pair_key IS NULL AND community_id IS NULL)
    OR (type = 'DIRECT' AND direct_pair_key IS NOT NULL AND activity_id IS NULL AND community_id IS NULL)
    OR (type = 'COMMUNITY' AND community_id IS NOT NULL AND activity_id IS NULL AND direct_pair_key IS NULL)
  );

CREATE UNIQUE INDEX uq_conversations_community
  ON conversations (community_id) WHERE community_id IS NOT NULL;

ALTER TABLE messages
  ADD COLUMN attachment_asset_id UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  ADD COLUMN attachment_url TEXT NULL,
  ADD COLUMN attachment_mime VARCHAR(64) NULL;
