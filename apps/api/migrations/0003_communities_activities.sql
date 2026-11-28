-- Batch 03: communities and activities (BACKEND_SCHEMA_API §4.4 Tables 9-13, §4.7 Tables 19-20).
-- Forward-only. Depends on 0002_identity_media.

-- Table 19: communities (lean curated Pune circles in MVP)
CREATE TABLE communities (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             VARCHAR(80) NOT NULL,
  name             VARCHAR(80) NOT NULL,
  description      VARCHAR(600) NOT NULL,
  rules_text       VARCHAR(1000) NOT NULL,
  category_id      UUID NOT NULL REFERENCES activity_categories (id) ON DELETE RESTRICT,
  neighborhood_id  UUID NULL REFERENCES neighborhoods (id) ON DELETE RESTRICT,
  cover_asset_id   UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  creator_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  join_policy      VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  is_seed_curated  BOOLEAN NOT NULL DEFAULT TRUE,
  member_count     INTEGER NOT NULL DEFAULT 1,
  status           VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ NULL,
  CONSTRAINT uq_communities_slug UNIQUE (slug),
  CONSTRAINT ck_communities_name CHECK (char_length(trim(name)) BETWEEN 3 AND 80),
  CONSTRAINT ck_communities_join_policy CHECK (join_policy IN ('OPEN', 'APPROVAL_REQUIRED')),
  CONSTRAINT ck_communities_member_count CHECK (member_count >= 0),
  CONSTRAINT ck_communities_status CHECK (status IN ('ACTIVE', 'PAUSED', 'ARCHIVED'))
);

CREATE INDEX idx_communities_browse
  ON communities (status, category_id, member_count DESC) WHERE deleted_at IS NULL;

CREATE TRIGGER trg_communities_updated_at
  BEFORE UPDATE ON communities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 20: community_members
CREATE TABLE community_members (
  community_id           UUID NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
  user_id                UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role                   VARCHAR(16) NOT NULL DEFAULT 'MEMBER',
  notify_new_activities  BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (community_id, user_id),
  CONSTRAINT ck_community_members_role CHECK (role IN ('ADMIN', 'MODERATOR', 'MEMBER'))
);

CREATE INDEX idx_comm_members_user ON community_members (user_id);

-- Table 9: activities
CREATE TABLE activities (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_user_id                UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  category_id                 UUID NOT NULL REFERENCES activity_categories (id) ON DELETE RESTRICT,
  community_id                UUID NULL REFERENCES communities (id) ON DELETE SET NULL,
  neighborhood_id             UUID NOT NULL REFERENCES neighborhoods (id) ON DELETE RESTRICT,
  cover_asset_id              UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  title                       VARCHAR(70) NOT NULL,
  description                 VARCHAR(800) NOT NULL,
  guidelines                  VARCHAR(300) NULL,
  join_rule                   VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  skill_level                 VARCHAR(20) NOT NULL DEFAULT 'ALL_LEVELS',
  cost_type                   VARCHAR(16) NOT NULL DEFAULT 'FREE',
  cost_amount_inr             INTEGER NULL,
  cost_note                   VARCHAR(80) NULL,
  vibe_tags                   TEXT[] NOT NULL DEFAULT '{}',
  start_time                  TIMESTAMPTZ NOT NULL,
  end_time                    TIMESTAMPTZ NOT NULL,
  venue_name                  VARCHAR(100) NOT NULL,
  venue_address               VARCHAR(200) NOT NULL,
  venue_location              GEOGRAPHY(Point, 4326) NOT NULL,
  -- PRIVATE: only returned to the host and CONFIRMED participants.
  meeting_point_instructions  VARCHAR(160) NULL,
  is_public_venue_confirmed   BOOLEAN NOT NULL DEFAULT FALSE,
  max_participants            SMALLINT NOT NULL DEFAULT 6,
  joined_count                SMALLINT NOT NULL DEFAULT 1,
  status                      VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
  cancellation_reason         VARCHAR(48) NULL,
  cancellation_note           VARCHAR(240) NULL,
  moderation_paused           BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_24h_sent_at        TIMESTAMPTZ NULL,
  reminder_2h_sent_at         TIMESTAMPTZ NULL,
  feedback_prompt_sent_at     TIMESTAMPTZ NULL,
  completed_at                TIMESTAMPTZ NULL,
  cancelled_at                TIMESTAMPTZ NULL,
  archived_at                 TIMESTAMPTZ NULL,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at                  TIMESTAMPTZ NULL,
  CONSTRAINT ck_activities_title CHECK (char_length(trim(title)) BETWEEN 5 AND 70),
  CONSTRAINT ck_activities_description CHECK (char_length(trim(description)) BETWEEN 20 AND 800),
  CONSTRAINT ck_activities_join_rule CHECK (join_rule IN ('OPEN', 'APPROVAL_REQUIRED')),
  CONSTRAINT ck_activities_skill_level
    CHECK (skill_level IN ('ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
  CONSTRAINT ck_activities_cost_type CHECK (cost_type IN ('FREE', 'SHARED_VENUE')),
  CONSTRAINT ck_activities_cost_amount
    CHECK (cost_amount_inr IS NULL OR cost_amount_inr BETWEEN 1 AND 10000),
  CONSTRAINT ck_activities_free_has_no_amount
    CHECK (cost_type <> 'FREE' OR cost_amount_inr IS NULL),
  CONSTRAINT ck_activities_vibe_tags CHECK (
    vibe_tags <@ ARRAY['beginner_friendly', 'alcohol_free', 'pet_friendly', 'women_only']::TEXT[]
  ),
  CONSTRAINT ck_activities_schedule CHECK (end_time > start_time),
  CONSTRAINT ck_activities_max_participants CHECK (max_participants BETWEEN 2 AND 50),
  CONSTRAINT ck_activities_joined_count
    CHECK (joined_count >= 1 AND joined_count <= max_participants),
  CONSTRAINT ck_activities_status CHECK (
    status IN ('DRAFT', 'PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'EXPIRED')
  ),
  CONSTRAINT ck_activities_cancellation_reason CHECK (
    cancellation_reason IS NULL OR cancellation_reason IN
      ('WEATHER', 'EMERGENCY', 'VENUE_UNAVAILABLE', 'LOW_TURNOUT', 'MODERATION_TAKEDOWN')
  ),
  -- Lifecycle invariants (§7.2): a plan leaves DRAFT only at a confirmed public venue, and a
  -- cancelled or completed plan records when (and, for cancellations, why).
  CONSTRAINT ck_activities_public_venue_before_publish
    CHECK (status = 'DRAFT' OR is_public_venue_confirmed),
  CONSTRAINT ck_activities_cancelled_fields
    CHECK (status <> 'CANCELLED' OR (cancellation_reason IS NOT NULL AND cancelled_at IS NOT NULL)),
  CONSTRAINT ck_activities_completed_fields
    CHECK (status <> 'COMPLETED' OR completed_at IS NOT NULL)
);

CREATE INDEX idx_activities_venue_gist ON activities USING GIST (venue_location);
-- Viewport queries cast to geometry (ST_MakeEnvelope); this keeps them on an index scan.
CREATE INDEX idx_activities_venue_geom_gist ON activities USING GIST ((venue_location::geometry));
CREATE INDEX idx_activities_discovery
  ON activities (status, start_time, neighborhood_id, category_id)
  WHERE deleted_at IS NULL AND moderation_paused = FALSE AND status IN ('PUBLISHED', 'FULL');
CREATE INDEX idx_activities_host
  ON activities (host_user_id, status, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_community
  ON activities (community_id, start_time) WHERE community_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_activities_reminders
  ON activities (status, start_time) WHERE status IN ('PUBLISHED', 'FULL') AND deleted_at IS NULL;

CREATE TRIGGER trg_activities_updated_at
  BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 10: activity_participants (seat-consuming members; source of truth for joined_count)
CREATE TABLE activity_participants (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id        UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  user_id            UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role               VARCHAR(16) NOT NULL DEFAULT 'PARTICIPANT',
  status             VARCHAR(16) NOT NULL DEFAULT 'CONFIRMED',
  attendance_status  VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN',
  leave_reason       VARCHAR(120) NULL,
  removal_reason     VARCHAR(48) NULL,
  is_late_cancel     BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at            TIMESTAMPTZ NULL,
  CONSTRAINT uq_activity_participants_activity_user UNIQUE (activity_id, user_id),
  CONSTRAINT ck_activity_participants_role CHECK (role IN ('HOST', 'PARTICIPANT')),
  CONSTRAINT ck_activity_participants_status CHECK (status IN ('CONFIRMED', 'LEFT', 'REMOVED')),
  CONSTRAINT ck_activity_participants_attendance
    CHECK (attendance_status IN ('UNKNOWN', 'ATTENDED', 'NO_SHOW')),
  CONSTRAINT ck_activity_participants_removal_reason CHECK (
    removal_reason IS NULL OR removal_reason IN ('DISRUPTIVE', 'UNRESPONSIVE', 'DUPLICATE', 'OTHER')
  ),
  CONSTRAINT ck_activity_participants_removed_has_reason
    CHECK (status <> 'REMOVED' OR removal_reason IS NOT NULL)
);

CREATE INDEX idx_part_active ON activity_participants (activity_id) WHERE status = 'CONFIRMED';
CREATE INDEX idx_part_user_upcoming ON activity_participants (user_id, status);

-- Table 11: activity_join_requests (approval-gated plans; separate from confirmed seats)
CREATE TABLE activity_join_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id          UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  requester_user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  intro_note           VARCHAR(140) NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  reviewed_by_user_id  UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  reviewed_at          TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_activity_join_requests_status CHECK (
    status IN ('PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN', 'EXPIRED_FULL', 'EXPIRED_TIME')
  )
);

-- At most one PENDING request per requester per plan; decided requests stay as history.
CREATE UNIQUE INDEX uq_join_requests_pending
  ON activity_join_requests (activity_id, requester_user_id) WHERE status = 'PENDING';
CREATE INDEX idx_join_req_host_queue
  ON activity_join_requests (activity_id, status, created_at) WHERE status = 'PENDING';
CREATE INDEX idx_join_req_user ON activity_join_requests (requester_user_id, status);

CREATE TRIGGER trg_activity_join_requests_updated_at
  BEFORE UPDATE ON activity_join_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 12: activity_feedback (private post-activity survey)
CREATE TABLE activity_feedback (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id          UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  user_id              UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  did_happen           VARCHAR(20) NOT NULL,
  matched_description  VARCHAR(16) NULL,
  group_welcoming      VARCHAR(16) NULL,
  private_comment      VARCHAR(250) NULL,
  safety_flagged       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_activity_feedback_activity_user UNIQUE (activity_id, user_id),
  CONSTRAINT ck_activity_feedback_did_happen
    CHECK (did_happen IN ('YES', 'HOST_NO_SHOW', 'CANCELLED_LATE')),
  CONSTRAINT ck_activity_feedback_matched_description
    CHECK (matched_description IS NULL OR matched_description IN ('YES', 'SOMEWHAT', 'NO')),
  CONSTRAINT ck_activity_feedback_group_welcoming
    CHECK (group_welcoming IS NULL OR group_welcoming IN ('YES', 'NEUTRAL', 'UNCOMFORTABLE'))
);

-- Table 13: saved_activities (bookmarks)
CREATE TABLE saved_activities (
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  activity_id  UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, activity_id)
);

CREATE INDEX idx_saved_activities_user_recent ON saved_activities (user_id, created_at DESC);
