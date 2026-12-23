import type {
  ActivityStatus,
  ActivityVibeTag,
  ActivityVisibility,
  AttendanceStatus,
  CancellationReason,
  CheckInMethod,
  CommunityJoinPolicy,
  CommunityMemberRole,
  CommunityStatus,
  CommunityVisibility,
  CostType,
  FeedbackDidHappen,
  FeedbackGroupWelcoming,
  FeedbackMatchedDescription,
  JoinRequestStatus,
  JoinRule,
  ParticipantRemovalReason,
  ParticipantRole,
  ParticipantStatus,
  RecurrenceRule,
  RefundPolicy,
  SkillLevel,
} from '@extroly/contracts';
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { geographyPointColumn } from '../spatial';
import { mediaAssets, users } from './identity.schema';
import { activityCategories, neighborhoods } from './reference.schema';

/** Batch 03 tables. DDL source of truth: migrations/0003_communities_activities.sql. */

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const communities = pgTable('communities', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 80 }).notNull(),
  name: varchar('name', { length: 80 }).notNull(),
  description: varchar('description', { length: 600 }).notNull(),
  rulesText: varchar('rules_text', { length: 1000 }).notNull(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => activityCategories.id),
  neighborhoodId: uuid('neighborhood_id').references(() => neighborhoods.id),
  coverAssetId: uuid('cover_asset_id').references(() => mediaAssets.id),
  creatorUserId: uuid('creator_user_id')
    .notNull()
    .references(() => users.id),
  joinPolicy: varchar('join_policy', { length: 20 })
    .$type<CommunityJoinPolicy>()
    .notNull()
    .default('OPEN'),
  visibility: varchar('visibility', { length: 20 })
    .$type<CommunityVisibility>()
    .notNull()
    .default('PUBLIC'),
  maxMembers: integer('max_members'),
  isOpenForJoining: boolean('is_open_for_joining').notNull().default(true),
  isSeedCurated: boolean('is_seed_curated').notNull().default(true),
  memberCount: integer('member_count').notNull().default(1),
  status: varchar('status', { length: 16 }).$type<CommunityStatus>().notNull().default('ACTIVE'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
});

export const communityMembers = pgTable(
  'community_members',
  {
    communityId: uuid('community_id')
      .notNull()
      .references(() => communities.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    role: varchar('role', { length: 16 }).$type<CommunityMemberRole>().notNull().default('MEMBER'),
    notifyNewActivities: boolean('notify_new_activities').notNull().default(true),
    joinedAt: timestamptz('joined_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.communityId, table.userId] })],
);

export const activities = pgTable('activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  hostUserId: uuid('host_user_id')
    .notNull()
    .references(() => users.id),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => activityCategories.id),
  communityId: uuid('community_id').references(() => communities.id),
  neighborhoodId: uuid('neighborhood_id')
    .notNull()
    .references(() => neighborhoods.id),
  coverAssetId: uuid('cover_asset_id').references(() => mediaAssets.id),
  title: varchar('title', { length: 70 }).notNull(),
  description: varchar('description', { length: 800 }).notNull(),
  guidelines: varchar('guidelines', { length: 300 }),
  joinRule: varchar('join_rule', { length: 24 }).$type<JoinRule>().notNull().default('OPEN'),
  skillLevel: varchar('skill_level', { length: 20 })
    .$type<SkillLevel>()
    .notNull()
    .default('ALL_LEVELS'),
  costType: varchar('cost_type', { length: 16 }).$type<CostType>().notNull().default('FREE'),
  costAmountInr: integer('cost_amount_inr'),
  costNote: varchar('cost_note', { length: 80 }),
  vibeTags: text('vibe_tags').array().$type<ActivityVibeTag[]>().notNull().default([]),
  startTime: timestamptz('start_time').notNull(),
  endTime: timestamptz('end_time').notNull(),
  venueName: varchar('venue_name', { length: 100 }).notNull(),
  venueAddress: varchar('venue_address', { length: 200 }).notNull(),
  venueLocation: geographyPointColumn('venue_location').notNull(),
  /** PRIVATE: only for the host and CONFIRMED participants. */
  meetingPointInstructions: varchar('meeting_point_instructions', { length: 160 }),
  isPublicVenueConfirmed: boolean('is_public_venue_confirmed').notNull().default(false),
  maxParticipants: smallint('max_participants').notNull().default(6),
  joinedCount: smallint('joined_count').notNull().default(1),
  status: varchar('status', { length: 20 }).$type<ActivityStatus>().notNull().default('DRAFT'),
  cancellationReason: varchar('cancellation_reason', { length: 48 }).$type<CancellationReason>(),
  cancellationNote: varchar('cancellation_note', { length: 240 }),
  moderationPaused: boolean('moderation_paused').notNull().default(false),
  reminder24hSentAt: timestamptz('reminder_24h_sent_at'),
  reminder2hSentAt: timestamptz('reminder_2h_sent_at'),
  feedbackPromptSentAt: timestamptz('feedback_prompt_sent_at'),
  completedAt: timestamptz('completed_at'),
  cancelledAt: timestamptz('cancelled_at'),
  archivedAt: timestamptz('archived_at'),
  visibility: varchar('visibility', { length: 24 })
    .$type<ActivityVisibility>()
    .notNull()
    .default('PUBLIC'),
  waitlistEnabled: boolean('waitlist_enabled').notNull().default(true),
  isSpontaneous: boolean('is_spontaneous').notNull().default(false),
  waitlistCount: integer('waitlist_count').notNull().default(0),
  recurrenceRule: varchar('recurrence_rule', { length: 16 }).$type<RecurrenceRule>().notNull().default('NONE'),
  recurrenceCount: integer('recurrence_count'),
  recurrenceUntil: timestamptz('recurrence_until'),
  isPaidExperience: boolean('is_paid_experience').notNull().default(false),
  platformFeeBps: smallint('platform_fee_bps').notNull().default(500),
  refundPolicy: varchar('refund_policy', { length: 32 })
    .$type<RefundPolicy>()
    .notNull()
    .default('FLEXIBLE_24H'),
  ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
});

export const activityParticipants = pgTable('activity_participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  role: varchar('role', { length: 16 }).$type<ParticipantRole>().notNull().default('PARTICIPANT'),
  status: varchar('status', { length: 16 })
    .$type<ParticipantStatus>()
    .notNull()
    .default('CONFIRMED'),
  attendanceStatus: varchar('attendance_status', { length: 16 })
    .$type<AttendanceStatus>()
    .notNull()
    .default('UNKNOWN'),
  leaveReason: varchar('leave_reason', { length: 120 }),
  removalReason: varchar('removal_reason', { length: 48 }).$type<ParticipantRemovalReason>(),
  isLateCancel: boolean('is_late_cancel').notNull().default(false),
  waitlistPosition: integer('waitlist_position'),
  checkinCode: varchar('checkin_code', { length: 12 }),
  checkedInAt: timestamptz('checked_in_at'),
  checkInMethod: varchar('check_in_method', { length: 16 }).$type<CheckInMethod>(),
  joinedAt: timestamptz('joined_at').notNull().defaultNow(),
  leftAt: timestamptz('left_at'),
});

export const activityJoinRequests = pgTable('activity_join_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id),
  requesterUserId: uuid('requester_user_id')
    .notNull()
    .references(() => users.id),
  introNote: varchar('intro_note', { length: 140 }),
  status: varchar('status', { length: 20 }).$type<JoinRequestStatus>().notNull().default('PENDING'),
  reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id),
  reviewedAt: timestamptz('reviewed_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const activityFeedback = pgTable('activity_feedback', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  didHappen: varchar('did_happen', { length: 20 }).$type<FeedbackDidHappen>().notNull(),
  matchedDescription: varchar('matched_description', {
    length: 16,
  }).$type<FeedbackMatchedDescription>(),
  groupWelcoming: varchar('group_welcoming', { length: 16 }).$type<FeedbackGroupWelcoming>(),
  privateComment: varchar('private_comment', { length: 250 }),
  safetyFlagged: boolean('safety_flagged').notNull().default(false),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const savedActivities = pgTable(
  'saved_activities',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    activityId: uuid('activity_id')
      .notNull()
      .references(() => activities.id),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.activityId] })],
);

export const activityHostCancellations = pgTable(
  'activity_host_cancellations',
  {
    activityId: uuid('activity_id')
      .primaryKey()
      .references(() => activities.id, { onDelete: 'cascade' }),
    hostUserId: uuid('host_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [index('idx_host_cancellations_recent').on(table.hostUserId, table.createdAt.desc())],
);

/** Batch 04 tables. Activity templates for quick re-creation. */
export const activityTemplates = pgTable('activity_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 70 }).notNull(),
  description: text('description').notNull(),
  categoryId: uuid('category_id').references(() => activityCategories.id),
  neighborhoodId: uuid('neighborhood_id').references(() => neighborhoods.id),
  venueName: varchar('venue_name', { length: 100 }),
  venueAddress: varchar('venue_address', { length: 200 }),
  lat: numeric('lat', { precision: 9, scale: 6 }),
  lng: numeric('lng', { precision: 9, scale: 6 }),
  meetingPointInstructions: varchar('meeting_point_instructions', { length: 160 }),
  startTimeOffsetMinutes: integer('start_time_offset_minutes'),
  durationMinutes: integer('duration_minutes'),
  maxParticipants: integer('max_participants'),
  skillLevel: varchar('skill_level', { length: 20 }),
  costType: varchar('cost_type', { length: 20 }),
  costAmountInr: integer('cost_amount_inr'),
  costNote: varchar('cost_note', { length: 80 }),
  joinRule: varchar('join_rule', { length: 20 }),
  isPublic: boolean('is_public').notNull().default(true),
  vibeTags: text('vibe_tags').array().notNull().default([]),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});
