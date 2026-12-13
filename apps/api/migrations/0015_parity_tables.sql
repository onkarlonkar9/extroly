-- Batch 15: Stitch parity tables, report evidence attachments, legal consents,
-- support tickets, chat media attachments, invitations, join requests, and ops notes.

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'media_assets'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%purpose%'
  LOOP
    EXECUTE format('ALTER TABLE media_assets DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE media_assets
  ADD CONSTRAINT ck_media_assets_purpose
  CHECK (purpose IN ('AVATAR', 'ACTIVITY_COVER', 'COMMUNITY_COVER', 'REPORT_EVIDENCE', 'CHAT_MEDIA', 'VERIFICATION_DOC'));

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS attachment_asset_id UUID NULL REFERENCES media_assets (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attachment_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS attachment_mime VARCHAR(64) NULL;

CREATE INDEX IF NOT EXISTS idx_messages_attachment
  ON messages (conversation_id, created_at DESC)
  WHERE attachment_asset_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE user_legal_consents (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  tos_version                VARCHAR(32) NOT NULL,
  privacy_version            VARCHAR(32) NOT NULL,
  safety_guidelines_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  weekly_digest_opt_in       BOOLEAN NOT NULL DEFAULT FALSE,
  source_screen              VARCHAR(48) NOT NULL DEFAULT 'sign_up',
  accepted_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_legal_consents_user
  ON user_legal_consents (user_id, accepted_at DESC);

CREATE TABLE support_tickets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  category        VARCHAR(32) NOT NULL
    CHECK (category IN ('ACCOUNT', 'SAFETY', 'PAYMENTS', 'BUG', 'FEEDBACK', 'OTHER')),
  subject         VARCHAR(120) NOT NULL CHECK (char_length(trim(subject)) BETWEEN 3 AND 120),
  message         VARCHAR(1500) NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 1500),
  contact_email   VARCHAR(255) NULL,
  status          VARCHAR(24) NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  resolution_note VARCHAR(500) NULL,
  resolved_at     TIMESTAMPTZ NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_user
  ON support_tickets (user_id, created_at DESC);

CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE report_attachments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id      UUID NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  media_asset_id UUID NOT NULL REFERENCES media_assets (id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_report_attachments_pair UNIQUE (report_id, media_asset_id)
);

CREATE INDEX idx_report_attachments_report
  ON report_attachments (report_id);

CREATE TABLE activity_invitations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id     UUID NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
  inviter_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invitee_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  message         VARCHAR(240) NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED')),
  responded_at    TIMESTAMPTZ NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_activity_invitations_distinct CHECK (inviter_user_id <> invitee_user_id),
  CONSTRAINT uq_activity_invitations_pair UNIQUE (activity_id, inviter_user_id, invitee_user_id)
);

CREATE INDEX idx_activity_invitations_invitee
  ON activity_invitations (invitee_user_id, status, created_at DESC);

CREATE TABLE community_join_requests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id        UUID NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
  user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  intro_note          VARCHAR(280) NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  reviewed_by_user_id UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  reviewed_at         TIMESTAMPTZ NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_community_join_requests_pair UNIQUE (community_id, user_id)
);

CREATE INDEX idx_community_join_requests_community
  ON community_join_requests (community_id, status, created_at DESC);

CREATE TRIGGER trg_community_join_requests_updated_at
  BEFORE UPDATE ON community_join_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE community_invites (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
  inviter_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invitee_user_id UUID NULL REFERENCES users (id) ON DELETE CASCADE,
  code            VARCHAR(24) NOT NULL UNIQUE,
  status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED')),
  expires_at      TIMESTAMPTZ NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_community_invites_community
  ON community_invites (community_id, created_at DESC);

CREATE TABLE moderation_case_notes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id           UUID NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  author_moderator_id UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  note                VARCHAR(600) NOT NULL CHECK (char_length(trim(note)) BETWEEN 2 AND 600),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_moderation_case_notes_report
  ON moderation_case_notes (report_id, created_at DESC);
