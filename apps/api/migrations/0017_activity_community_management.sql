-- Batch 17: Public/Private activities, configurable activity invite links,
-- Community visibility (PUBLIC / PRIVATE / CLOSE_FRIENDS), max_members capacity,
-- open/closed membership, and group ANNOUNCEMENT message kind.
-- Forward-only migration.

-- 1. Communities visibility, capacity, and open/closed join control
ALTER TABLE communities
  ADD COLUMN IF NOT EXISTS visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC'
    CONSTRAINT ck_communities_visibility CHECK (visibility IN ('PUBLIC', 'PRIVATE', 'CLOSE_FRIENDS')),
  ADD COLUMN IF NOT EXISTS max_members INTEGER NULL
    CONSTRAINT ck_communities_max_members CHECK (max_members IS NULL OR max_members BETWEEN 2 AND 500),
  ADD COLUMN IF NOT EXISTS is_open_for_joining BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_communities_visibility
  ON communities (visibility, status, member_count DESC)
  WHERE deleted_at IS NULL;

-- 2. Allow 'PRIVATE' on activities.visibility while keeping legacy values
ALTER TABLE activities DROP CONSTRAINT IF EXISTS ck_activities_visibility;
ALTER TABLE activities
  ADD CONSTRAINT ck_activities_visibility
  CHECK (visibility IN ('PUBLIC', 'PRIVATE', 'CONNECTIONS', 'COMMUNITY_ONLY', 'UNLISTED'));

-- 3. Configurable access mode & revocation on activity invite links (`friend_invites`)
ALTER TABLE friend_invites
  ADD COLUMN IF NOT EXISTS access_mode VARCHAR(24) NOT NULL DEFAULT 'APPROVAL_REQUIRED'
    CONSTRAINT ck_friend_invites_access_mode CHECK (access_mode IN ('DIRECT_JOIN', 'APPROVAL_REQUIRED')),
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ NULL;

-- 4. Allow 'ANNOUNCEMENT' message kind in group chats
ALTER TABLE messages DROP CONSTRAINT IF EXISTS ck_messages_kind;
ALTER TABLE messages
  ADD CONSTRAINT ck_messages_kind
  CHECK (kind IN ('TEXT', 'SYSTEM', 'ANNOUNCEMENT'));
