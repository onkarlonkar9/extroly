-- Batch 04: social graph and messaging (BACKEND_SCHEMA_API §4.5 Tables 14-15, §4.6 Tables 16-18).
-- Forward-only. Depends on 0003_communities_activities.

-- Table 14: connection_requests (only between people with shared context in MVP)
CREATE TABLE connection_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source_activity_id   UUID NULL REFERENCES activities (id) ON DELETE SET NULL,
  source_community_id  UUID NULL REFERENCES communities (id) ON DELETE SET NULL,
  intro_note           VARCHAR(140) NULL,
  status               VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  cooldown_until       TIMESTAMPTZ NULL,
  responded_at         TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_connection_requests_not_self CHECK (requester_id <> recipient_id),
  -- Enforced on insert. ON DELETE SET NULL may later clear the source on decided history rows.
  CONSTRAINT ck_connection_requests_shared_context
    CHECK (status <> 'PENDING' OR source_activity_id IS NOT NULL OR source_community_id IS NOT NULL),
  CONSTRAINT ck_connection_requests_status
    CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN'))
);

-- One pending request per pair in either direction (A->B blocks a simultaneous B->A).
CREATE UNIQUE INDEX uq_connection_requests_pending_pair
  ON connection_requests (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id))
  WHERE status = 'PENDING';
CREATE INDEX idx_conn_req_recipient
  ON connection_requests (recipient_id, status, created_at) WHERE status = 'PENDING';

-- Table 15: user_connections (canonical ordered pair)
CREATE TABLE user_connections (
  user_a_id           UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user_b_id           UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source_activity_id  UUID NULL REFERENCES activities (id) ON DELETE SET NULL,
  connected_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_a_id, user_b_id),
  CONSTRAINT ck_user_connections_ordered CHECK (user_a_id < user_b_id)
);

CREATE INDEX idx_conn_user_b ON user_connections (user_b_id);

-- Table 16: conversations (activity group chats and 1:1 connection DMs)
CREATE TABLE conversations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type                  VARCHAR(20) NOT NULL,
  activity_id           UUID NULL REFERENCES activities (id) ON DELETE CASCADE,
  direct_pair_key       VARCHAR(73) NULL,
  status                VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  last_message_id       UUID NULL,
  last_message_at       TIMESTAMPTZ NULL,
  last_message_preview  VARCHAR(120) NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_conversations_type CHECK (type IN ('ACTIVITY_GROUP', 'DIRECT')),
  CONSTRAINT ck_conversations_status CHECK (status IN ('ACTIVE', 'READ_ONLY', 'ARCHIVED', 'LOCKED')),
  CONSTRAINT ck_conversations_exclusive_owner CHECK (
    (type = 'ACTIVITY_GROUP' AND activity_id IS NOT NULL AND direct_pair_key IS NULL)
    OR (type = 'DIRECT' AND direct_pair_key IS NOT NULL AND activity_id IS NULL)
  ),
  -- "{smaller uuid}:{larger uuid}"
  CONSTRAINT ck_conversations_direct_pair_key CHECK (
    direct_pair_key IS NULL
    OR (
      direct_pair_key ~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$'
      -- Byte order of lowercase hex text matches uuid ordering.
      AND split_part(direct_pair_key, ':', 1) COLLATE "C" < split_part(direct_pair_key, ':', 2) COLLATE "C"
    )
  )
);

CREATE UNIQUE INDEX uq_conversations_activity ON conversations (activity_id) WHERE activity_id IS NOT NULL;
CREATE UNIQUE INDEX uq_conversations_direct_pair
  ON conversations (direct_pair_key) WHERE direct_pair_key IS NOT NULL;
CREATE INDEX idx_conv_inbox ON conversations (last_message_at DESC);

CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 17: conversation_members (room authorization, unread counters, mutes)
CREATE TABLE conversation_members (
  conversation_id       UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role                  VARCHAR(16) NOT NULL DEFAULT 'MEMBER',
  membership_status     VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  unread_count          INTEGER NOT NULL DEFAULT 0,
  last_read_message_id  UUID NULL,
  last_read_at          TIMESTAMPTZ NULL,
  muted_until           TIMESTAMPTZ NULL,
  joined_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at               TIMESTAMPTZ NULL,
  PRIMARY KEY (conversation_id, user_id),
  CONSTRAINT ck_conversation_members_role CHECK (role IN ('HOST', 'MEMBER')),
  CONSTRAINT ck_conversation_members_status
    CHECK (membership_status IN ('ACTIVE', 'LEFT', 'REMOVED')),
  CONSTRAINT ck_conversation_members_unread CHECK (unread_count >= 0)
);

CREATE INDEX idx_conv_members_user_active
  ON conversation_members (user_id, membership_status) WHERE membership_status = 'ACTIVE';

-- Table 18: messages (plain text + system events; PostgreSQL-first)
CREATE TABLE messages (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id    UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  sender_id          UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  kind               VARCHAR(16) NOT NULL DEFAULT 'TEXT',
  system_event_type  VARCHAR(32) NULL,
  body               VARCHAR(1000) NOT NULL,
  client_message_id  UUID NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at         TIMESTAMPTZ NULL,
  CONSTRAINT ck_messages_kind CHECK (kind IN ('TEXT', 'SYSTEM')),
  CONSTRAINT ck_messages_system_event_type CHECK (
    system_event_type IS NULL OR system_event_type IN
      ('JOINED', 'LEFT', 'REMOVED', 'SCHEDULE_UPDATED', 'VENUE_UPDATED', 'CANCELLED', 'CONNECTED')
  ),
  -- SYSTEM messages always name their event; TEXT messages never do.
  CONSTRAINT ck_messages_system_event_matches_kind
    CHECK ((kind = 'SYSTEM') = (system_event_type IS NOT NULL)),
  CONSTRAINT ck_messages_body CHECK (char_length(trim(body)) BETWEEN 1 AND 1000)
);

-- Retry idempotency across WebSocket and REST sends.
CREATE UNIQUE INDEX uq_messages_client_message
  ON messages (conversation_id, sender_id, client_message_id) WHERE client_message_id IS NOT NULL;
CREATE INDEX idx_messages_history
  ON messages (conversation_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;

-- conversations.last_message_id is added after messages exists to avoid a creation cycle.
ALTER TABLE conversations
  ADD CONSTRAINT fk_conversations_last_message
  FOREIGN KEY (last_message_id) REFERENCES messages (id) ON DELETE SET NULL;
