-- Batch 05: notifications, safety, moderation, and audit (BACKEND_SCHEMA_API §4.8 Tables 21-23,
-- §4.9 Tables 24-27). Forward-only. Depends on 0004_connections_messaging.

-- Table 21: notifications (in-app Notification Centre)
CREATE TABLE notifications (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  actor_user_id      UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  category           VARCHAR(20) NOT NULL,
  type               VARCHAR(40) NOT NULL,
  title              VARCHAR(100) NOT NULL,
  body               VARCHAR(240) NOT NULL,
  target_type        VARCHAR(24) NULL,
  target_id          UUID NULL,
  deep_link_path     VARCHAR(160) NULL,
  read_at            TIMESTAMPTZ NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_notifications_category
    CHECK (category IN ('ACTIVITIES', 'REQUESTS', 'SOCIAL', 'COMMUNITIES', 'SAFETY')),
  CONSTRAINT ck_notifications_target_type CHECK (
    target_type IS NULL OR target_type IN ('ACTIVITY', 'CONVERSATION', 'PROFILE', 'COMMUNITY', 'REPORT')
  ),
  CONSTRAINT ck_notifications_deep_link_path CHECK (deep_link_path IS NULL OR deep_link_path ~ '^/')
);

CREATE INDEX idx_notif_recipient_feed ON notifications (recipient_user_id, created_at DESC, id DESC);
CREATE INDEX idx_notif_unread ON notifications (recipient_user_id) WHERE read_at IS NULL;

-- Table 22: notification_preferences (1:1 with users; IST quiet hours)
CREATE TABLE notification_preferences (
  user_id                     UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  push_reminders              BOOLEAN NOT NULL DEFAULT TRUE,
  push_join_updates           BOOLEAN NOT NULL DEFAULT TRUE,
  push_chat_messages          BOOLEAN NOT NULL DEFAULT TRUE,
  push_connections            BOOLEAN NOT NULL DEFAULT TRUE,
  push_communities            BOOLEAN NOT NULL DEFAULT TRUE,
  email_cancellations_alerts  BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_hours_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_start_ist             TIME NOT NULL DEFAULT '23:00:00',
  quiet_end_ist               TIME NOT NULL DEFAULT '07:00:00',
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON notification_preferences
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Table 23: push_tokens (Expo / FCM / APNs devices)
CREATE TABLE push_tokens (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token         VARCHAR(255) NOT NULL,
  platform      VARCHAR(12) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_push_tokens_token UNIQUE (token),
  CONSTRAINT ck_push_tokens_platform CHECK (platform IN ('IOS', 'ANDROID'))
);

CREATE INDEX idx_push_user_active ON push_tokens (user_id) WHERE is_active = TRUE;

-- Table 24: user_blocks (bidirectional isolation, checked in every peer-facing query)
CREATE TABLE user_blocks (
  blocker_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  blocked_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT ck_user_blocks_not_self CHECK (blocker_id <> blocked_id)
);

CREATE INDEX idx_blocks_blocked ON user_blocks (blocked_id);

-- Table 25: reports (one queue for user, activity, message, and community reports)
CREATE TABLE reports (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Required on insert by the API; becomes NULL only when the reporter is purged (DPDP).
  reporter_user_id          UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  target_type               VARCHAR(16) NOT NULL,
  target_id                 UUID NOT NULL,
  reported_user_id          UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  reason                    VARCHAR(36) NOT NULL,
  details                   VARCHAR(500) NULL,
  evidence_snapshot         JSONB NOT NULL DEFAULT '{}',
  severity_tier             VARCHAR(4) NOT NULL DEFAULT 'P1',
  status                    VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED',
  reporter_resolution_note  VARCHAR(240) NULL,
  assigned_moderator_id     UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  resolved_at               TIMESTAMPTZ NULL,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_reports_target_type CHECK (target_type IN ('USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY')),
  CONSTRAINT ck_reports_reason CHECK (reason IN (
    'HARASSMENT_FLIRTING', 'PRIVATE_RESIDENCE', 'FAKE_SCAM', 'COMMERCIAL_SPAM',
    'INAPPROPRIATE_MESSAGE', 'NO_SHOW_MISLEADING', 'SUSPECTED_UNDERAGE', 'OFFLINE_INCIDENT', 'OTHER'
  )),
  CONSTRAINT ck_reports_evidence_is_object CHECK (jsonb_typeof(evidence_snapshot) = 'object'),
  CONSTRAINT ck_reports_severity_tier CHECK (severity_tier IN ('P0', 'P1', 'P2')),
  CONSTRAINT ck_reports_status
    CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'ACTION_TAKEN', 'CLOSED_NO_VIOLATION'))
);

-- One report per reporter per target, so one person cannot trip the 3-report auto-hide.
CREATE UNIQUE INDEX uq_reports_reporter_target ON reports (reporter_user_id, target_type, target_id);
CREATE INDEX idx_reports_queue ON reports (status, severity_tier, created_at);
CREATE INDEX idx_reports_target ON reports (target_type, target_id);
CREATE INDEX idx_reports_reporter ON reports (reporter_user_id, created_at DESC);

-- The evidence snapshot is captured at submission and must never change afterwards.
CREATE OR REPLACE FUNCTION forbid_evidence_snapshot_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.evidence_snapshot IS DISTINCT FROM OLD.evidence_snapshot THEN
    RAISE EXCEPTION 'reports.evidence_snapshot is immutable'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reports_evidence_immutable
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION forbid_evidence_snapshot_update();

-- Table 26: moderation_actions (append-only enforcement log)
CREATE TABLE moderation_actions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id           UUID NULL REFERENCES reports (id) ON DELETE SET NULL,
  actor_moderator_id  UUID NULL REFERENCES users (id) ON DELETE SET NULL,
  target_type         VARCHAR(16) NOT NULL,
  target_id           UUID NOT NULL,
  action_type         VARCHAR(32) NOT NULL,
  reason              VARCHAR(300) NOT NULL,
  expires_at          TIMESTAMPTZ NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_moderation_actions_target_type
    CHECK (target_type IN ('USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY')),
  CONSTRAINT ck_moderation_actions_action_type CHECK (action_type IN (
    'AUTO_PAUSE_VISIBILITY', 'WARNING', 'HIDE_ACTIVITY', 'CANCEL_ACTIVITY',
    'SUSPEND_USER', 'BAN_USER', 'RESTORE', 'DISMISS'
  )),
  CONSTRAINT ck_moderation_actions_reason CHECK (char_length(trim(reason)) >= 1)
);

CREATE INDEX idx_mod_actions_target ON moderation_actions (target_type, target_id, created_at DESC);
CREATE INDEX idx_mod_actions_actor ON moderation_actions (actor_moderator_id, created_at DESC);

-- Table 27: admin_audit_logs (append-only privileged-action trail)
CREATE TABLE admin_audit_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  action         VARCHAR(64) NOT NULL,
  resource_type  VARCHAR(32) NOT NULL,
  resource_id    UUID NULL,
  metadata       JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_admin_audit_logs_metadata_is_object CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX idx_admin_logs_time ON admin_audit_logs (created_at DESC);
CREATE INDEX idx_admin_logs_admin ON admin_audit_logs (admin_user_id, created_at DESC);

-- Append-only ledgers: no DELETE, and no UPDATE except the foreign keys PostgreSQL itself
-- nulls out via ON DELETE SET NULL (column names passed as trigger arguments).
CREATE OR REPLACE FUNCTION enforce_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  old_row JSONB;
  new_row JSONB;
  nullable_fk TEXT;
  arg_index INTEGER;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION '% is append-only; rows cannot be deleted', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  old_row := to_jsonb(OLD);
  new_row := to_jsonb(NEW);
  -- Index TG_ARGV via TG_NARGS: it is not a usable array when the trigger has no arguments.
  FOR arg_index IN 0 .. TG_NARGS - 1 LOOP
    nullable_fk := TG_ARGV[arg_index];
    IF new_row -> nullable_fk = 'null'::jsonb THEN
      old_row := old_row - nullable_fk;
      new_row := new_row - nullable_fk;
    END IF;
  END LOOP;

  IF old_row IS DISTINCT FROM new_row THEN
    RAISE EXCEPTION '% is append-only; rows cannot be modified', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_moderation_actions_append_only
  BEFORE UPDATE OR DELETE ON moderation_actions
  FOR EACH ROW EXECUTE FUNCTION enforce_append_only('report_id', 'actor_moderator_id');

CREATE TRIGGER trg_admin_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION enforce_append_only();
