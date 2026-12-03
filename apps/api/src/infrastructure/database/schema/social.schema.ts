import type {
  ConnectionRequestStatus,
  ConversationMemberRole,
  ConversationMembershipStatus,
  ConversationStatus,
  ConversationType,
  MessageKind,
  SystemEventType,
} from '@extroly/contracts';
import { integer, pgTable, primaryKey, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { activities, communities } from './activities.schema';
import { mediaAssets, users } from './identity.schema';

/** Batch 04 tables. DDL source of truth: migrations/0004_connections_messaging.sql. */

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const connectionRequests = pgTable('connection_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  requesterId: uuid('requester_id')
    .notNull()
    .references(() => users.id),
  recipientId: uuid('recipient_id')
    .notNull()
    .references(() => users.id),
  sourceActivityId: uuid('source_activity_id').references(() => activities.id),
  sourceCommunityId: uuid('source_community_id').references(() => communities.id),
  introNote: varchar('intro_note', { length: 140 }),
  status: varchar('status', { length: 16 })
    .$type<ConnectionRequestStatus>()
    .notNull()
    .default('PENDING'),
  cooldownUntil: timestamptz('cooldown_until'),
  respondedAt: timestamptz('responded_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/** Canonical pair: always insert with `userAId < userBId`. */
export const userConnections = pgTable(
  'user_connections',
  {
    userAId: uuid('user_a_id')
      .notNull()
      .references(() => users.id),
    userBId: uuid('user_b_id')
      .notNull()
      .references(() => users.id),
    sourceActivityId: uuid('source_activity_id').references(() => activities.id),
    connectedAt: timestamptz('connected_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userAId, table.userBId] })],
);

export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: varchar('type', { length: 20 }).$type<ConversationType>().notNull(),
  activityId: uuid('activity_id').references(() => activities.id),
  communityId: uuid('community_id').references(() => communities.id),
  /** `"{smaller uuid}:{larger uuid}"` for DIRECT conversations. */
  directPairKey: varchar('direct_pair_key', { length: 73 }),
  status: varchar('status', { length: 16 }).$type<ConversationStatus>().notNull().default('ACTIVE'),
  lastMessageId: uuid('last_message_id'),
  lastMessageAt: timestamptz('last_message_at'),
  lastMessagePreview: varchar('last_message_preview', { length: 120 }),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const conversationMembers = pgTable(
  'conversation_members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    role: varchar('role', { length: 16 })
      .$type<ConversationMemberRole>()
      .notNull()
      .default('MEMBER'),
    membershipStatus: varchar('membership_status', { length: 16 })
      .$type<ConversationMembershipStatus>()
      .notNull()
      .default('ACTIVE'),
    unreadCount: integer('unread_count').notNull().default(0),
    lastReadMessageId: uuid('last_read_message_id'),
    lastReadAt: timestamptz('last_read_at'),
    mutedUntil: timestamptz('muted_until'),
    joinedAt: timestamptz('joined_at').notNull().defaultNow(),
    leftAt: timestamptz('left_at'),
  },
  (table) => [primaryKey({ columns: [table.conversationId, table.userId] })],
);

export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id')
    .notNull()
    .references(() => conversations.id),
  senderId: uuid('sender_id').references(() => users.id),
  kind: varchar('kind', { length: 16 }).$type<MessageKind>().notNull().default('TEXT'),
  systemEventType: varchar('system_event_type', { length: 32 }).$type<SystemEventType>(),
  body: varchar('body', { length: 1000 }).notNull(),
  clientMessageId: uuid('client_message_id'),
  attachmentAssetId: uuid('attachment_asset_id').references(() => mediaAssets.id),
  attachmentUrl: text('attachment_url'),
  attachmentMime: varchar('attachment_mime', { length: 64 }),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
});
