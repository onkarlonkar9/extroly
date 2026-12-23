import type {
  ModerationActionType,
  NotificationCategory,
  NotificationTargetType,
  PushPlatform,
  ReportReason,
  ReportSeverityTier,
  ReportStatus,
  ReportTargetType,
} from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  time,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './identity.schema';
import { activities } from './activities.schema';

/** Batch 05 tables. DDL source of truth: migrations/0005_notifications_safety.sql. */

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  recipientUserId: uuid('recipient_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  category: varchar('category', { length: 20 }).$type<NotificationCategory>().notNull(),
  type: varchar('type', { length: 40 }).notNull(),
  title: varchar('title', { length: 100 }).notNull(),
  body: varchar('body', { length: 240 }).notNull(),
  targetType: varchar('target_type', { length: 24 }).$type<NotificationTargetType>(),
  targetId: uuid('target_id'),
  deepLinkPath: varchar('deep_link_path', { length: 160 }),
  readAt: timestamptz('read_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const notificationPreferences = pgTable('notification_preferences', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  pushReminders: boolean('push_reminders').notNull().default(true),
  pushJoinUpdates: boolean('push_join_updates').notNull().default(true),
  pushChatMessages: boolean('push_chat_messages').notNull().default(true),
  pushConnections: boolean('push_connections').notNull().default(true),
  pushCommunities: boolean('push_communities').notNull().default(true),
  emailCancellationsAlerts: boolean('email_cancellations_alerts').notNull().default(true),
  quietHoursEnabled: boolean('quiet_hours_enabled').notNull().default(true),
  /** Asia/Kolkata wall-clock time, `HH:MM:SS`. */
  quietStartIst: time('quiet_start_ist').notNull().default('23:00:00'),
  quietEndIst: time('quiet_end_ist').notNull().default('07:00:00'),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: varchar('token', { length: 255 }).notNull().unique('uq_push_tokens_token'),
    platform: varchar('platform', { length: 12 }).$type<PushPlatform>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    lastUsedAt: timestamptz('last_used_at').notNull().defaultNow(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_push_user_active')
      .on(table.userId)
      .where(sql`${table.isActive} = TRUE`),
  ],
);

/** Pending Expo ticket receipts let the service disable tokens rejected by APNs/FCM. */
export const expoPushReceipts = pgTable(
  'expo_push_receipts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ticketId: varchar('ticket_id', { length: 64 }).notNull().unique('uq_expo_push_receipts_ticket'),
    pushTokenId: uuid('push_token_id')
      .notNull()
      .references(() => pushTokens.id, { onDelete: 'cascade' }),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    processedAt: timestamptz('processed_at'),
  },
  (table) => [
    index('idx_expo_push_receipts_pending')
      .on(table.createdAt)
      .where(sql`${table.processedAt} IS NULL`),
  ],
);

export const userBlocks = pgTable(
  'user_blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.blockerId, table.blockedId] })],
);

export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Always set on insert; NULL only after the reporter's account is purged. */
  reporterUserId: uuid('reporter_user_id').references(() => users.id),
  targetType: varchar('target_type', { length: 16 }).$type<ReportTargetType>().notNull(),
  targetId: uuid('target_id').notNull(),
  reportedUserId: uuid('reported_user_id').references(() => users.id),
  reason: varchar('reason', { length: 36 }).$type<ReportReason>().notNull(),
  details: varchar('details', { length: 500 }),
  /** Immutable after insert (enforced by trigger). */
  evidenceSnapshot: jsonb('evidence_snapshot')
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  severityTier: varchar('severity_tier', { length: 4 })
    .$type<ReportSeverityTier>()
    .notNull()
    .default('P1'),
  status: varchar('status', { length: 24 }).$type<ReportStatus>().notNull().default('SUBMITTED'),
  reporterResolutionNote: varchar('reporter_resolution_note', { length: 240 }),
  assignedModeratorId: uuid('assigned_moderator_id').references(() => users.id),
  resolvedAt: timestamptz('resolved_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/** Append-only (enforced by trigger). */
export const moderationActions = pgTable('moderation_actions', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id').references(() => reports.id),
  actorModeratorId: uuid('actor_moderator_id').references(() => users.id),
  targetType: varchar('target_type', { length: 16 }).$type<ReportTargetType>().notNull(),
  targetId: uuid('target_id').notNull(),
  actionType: varchar('action_type', { length: 32 }).$type<ModerationActionType>().notNull(),
  reason: varchar('reason', { length: 300 }).notNull(),
  expiresAt: timestamptz('expires_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/** Append-only (enforced by trigger). */
export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminUserId: uuid('admin_user_id')
    .notNull()
    .references(() => users.id),
  action: varchar('action', { length: 64 }).notNull(),
  resourceType: varchar('resource_type', { length: 32 }).notNull(),
  resourceId: uuid('resource_id'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/** Safety check-ins: users opt in when joining an activity alone; must confirm by deadline. */
export const safetyCheckins = pgTable(
  'safety_checkins',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    activityId: uuid('activity_id')
      .notNull()
      .references(() => activities.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 16 }).notNull().default('PENDING'),
    deadlineAt: timestamptz('deadline_at').notNull(),
    checkedInAt: timestamptz('checked_in_at'),
    escalatedAt: timestamptz('escalated_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_safety_checkins_pending')
      .on(table.deadlineAt)
      .where(sql`${table.status} = 'PENDING' AND ${table.escalatedAt} IS NULL`),
  ],
);
