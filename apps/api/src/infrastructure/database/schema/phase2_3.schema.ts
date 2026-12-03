import type {
  AnnouncementAudience,
  BookingStatus,
  InviteType,
  KudosBadge,
  PaymentMethod,
  PayoutMethod,
  PayoutStatus,
  ReviewModerationStatus,
  SpontaneousMoodTag,
  SpontaneousStatus,
  VerificationDocType,
  VerificationStatus,
  VerificationType,
} from '@extroly/contracts';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { activities, communities } from './activities.schema';
import { mediaAssets, users } from './identity.schema';
import { neighborhoods } from './reference.schema';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const authOauthAccounts = pgTable('auth_oauth_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 32 }).notNull(),
  providerSubject: varchar('provider_subject', { length: 160 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  emailVerified: boolean('email_verified').notNull().default(true),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const spontaneousAvailabilities = pgTable('spontaneous_availabilities', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  neighborhoodId: uuid('neighborhood_id')
    .notNull()
    .references(() => neighborhoods.id),
  status: varchar('status', { length: 20 }).$type<SpontaneousStatus>().notNull().default('ACTIVE'),
  moodTag: varchar('mood_tag', { length: 32 })
    .$type<SpontaneousMoodTag>()
    .notNull()
    .default('coffee'),
  durationMinutes: smallint('duration_minutes').notNull().default(90),
  note: varchar('note', { length: 280 }),
  expiresAt: timestamptz('expires_at').notNull(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const friendInvites = pgTable('friend_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  inviterUserId: uuid('inviter_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  code: varchar('code', { length: 32 }).notNull(),
  inviteType: varchar('invite_type', { length: 24 })
    .$type<InviteType>()
    .notNull()
    .default('QR_CODE'),
  targetActivityId: uuid('target_activity_id').references(() => activities.id),
  maxUses: integer('max_uses').notNull().default(25),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: timestamptz('expires_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const friendInviteRedemptions = pgTable('friend_invite_redemptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  inviteId: uuid('invite_id')
    .notNull()
    .references(() => friendInvites.id, { onDelete: 'cascade' }),
  redeemedByUserId: uuid('redeemed_by_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const savedCollections = pgTable('saved_collections', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 64 }).notNull(),
  description: varchar('description', { length: 200 }),
  coverIcon: varchar('cover_icon', { length: 40 }).notNull().default('bookmark'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const savedCollectionItems = pgTable(
  'saved_collection_items',
  {
    collectionId: uuid('collection_id')
      .notNull()
      .references(() => savedCollections.id, { onDelete: 'cascade' }),
    activityId: uuid('activity_id')
      .notNull()
      .references(() => activities.id, { onDelete: 'cascade' }),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.collectionId, table.activityId] })],
);

export const communityPosts = pgTable('community_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  communityId: uuid('community_id')
    .notNull()
    .references(() => communities.id, { onDelete: 'cascade' }),
  authorUserId: uuid('author_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 120 }),
  body: varchar('body', { length: 1200 }).notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  likesCount: integer('likes_count').notNull().default(0),
  commentsCount: integer('comments_count').notNull().default(0),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
});

export const communityPostLikes = pgTable(
  'community_post_likes',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => communityPosts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })],
);

export const communityPostComments = pgTable('community_post_comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  postId: uuid('post_id')
    .notNull()
    .references(() => communityPosts.id, { onDelete: 'cascade' }),
  authorUserId: uuid('author_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  body: varchar('body', { length: 600 }).notNull(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
});

export const userVerifications = pgTable('user_verifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  verificationType: varchar('verification_type', { length: 32 })
    .$type<VerificationType>()
    .notNull()
    .default('IDENTITY_KYC'),
  status: varchar('status', { length: 24 })
    .$type<VerificationStatus>()
    .notNull()
    .default('PENDING'),
  documentType: varchar('document_type', { length: 32 }).$type<VerificationDocType>().notNull(),
  documentLast4: varchar('document_last4', { length: 8 }).notNull(),
  documentAssetId: uuid('document_asset_id').references(() => mediaAssets.id),
  selfieAssetId: uuid('selfie_asset_id').references(() => mediaAssets.id),
  notes: varchar('notes', { length: 500 }),
  rejectionReason: varchar('rejection_reason', { length: 300 }),
  reviewedByAdminId: uuid('reviewed_by_admin_id').references(() => users.id),
  submittedAt: timestamptz('submitted_at').notNull().defaultNow(),
  reviewedAt: timestamptz('reviewed_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const hostPayoutAccounts = pgTable('host_payout_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  hostUserId: uuid('host_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  method: varchar('method', { length: 24 }).$type<PayoutMethod>().notNull().default('UPI'),
  upiId: varchar('upi_id', { length: 100 }),
  bankAccountLast4: varchar('bank_account_last4', { length: 8 }),
  bankIfsc: varchar('bank_ifsc', { length: 20 }),
  accountHolderName: varchar('account_holder_name', { length: 120 }).notNull(),
  isVerified: boolean('is_verified').notNull().default(false),
  isDefault: boolean('is_default').notNull().default(true),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const experienceBookings = pgTable('experience_bookings', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  seats: smallint('seats').notNull().default(1),
  unitAmountInr: integer('unit_amount_inr').notNull(),
  subtotalInr: integer('subtotal_inr').notNull(),
  platformFeeInr: integer('platform_fee_inr').notNull(),
  totalAmountInr: integer('total_amount_inr').notNull(),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  paymentProvider: varchar('payment_provider', { length: 24 }).notNull().default('RAZORPAY'),
  paymentMethod: varchar('payment_method', { length: 24 })
    .$type<PaymentMethod>()
    .notNull()
    .default('UPI'),
  providerOrderId: varchar('provider_order_id', { length: 120 }),
  providerPaymentId: varchar('provider_payment_id', { length: 120 }),
  status: varchar('status', { length: 24 })
    .$type<BookingStatus>()
    .notNull()
    .default('PENDING_PAYMENT'),
  bookingCode: varchar('booking_code', { length: 20 }).notNull(),
  refundReason: varchar('refund_reason', { length: 300 }),
  refundAmountInr: integer('refund_amount_inr'),
  paidAt: timestamptz('paid_at'),
  refundedAt: timestamptz('refunded_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const hostPayouts = pgTable('host_payouts', {
  id: uuid('id').primaryKey().defaultRandom(),
  hostUserId: uuid('host_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  payoutAccountId: uuid('payout_account_id').references(() => hostPayoutAccounts.id),
  grossAmountInr: integer('gross_amount_inr').notNull(),
  platformFeeInr: integer('platform_fee_inr').notNull(),
  netAmountInr: integer('net_amount_inr').notNull(),
  status: varchar('status', { length: 20 }).$type<PayoutStatus>().notNull().default('PENDING'),
  referenceUtr: varchar('reference_utr', { length: 80 }),
  periodStart: timestamptz('period_start'),
  periodEnd: timestamptz('period_end'),
  settledAt: timestamptz('settled_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const activityReviews = pgTable('activity_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  reviewerUserId: uuid('reviewer_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  hostUserId: uuid('host_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  rating: smallint('rating').notNull(),
  comment: varchar('comment', { length: 600 }),
  kudosTags: text('kudos_tags').array().$type<string[]>().notNull().default([]),
  moderationStatus: varchar('moderation_status', { length: 24 })
    .$type<ReviewModerationStatus>()
    .notNull()
    .default('VISIBLE'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const groupKudos = pgTable('group_kudos', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  fromUserId: uuid('from_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  toUserId: uuid('to_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  badge: varchar('badge', { length: 40 }).$type<KudosBadge>().notNull(),
  note: varchar('note', { length: 200 }),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const platformAnnouncements = pgTable('platform_announcements', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminUserId: uuid('admin_user_id')
    .notNull()
    .references(() => users.id),
  title: varchar('title', { length: 120 }).notNull(),
  body: varchar('body', { length: 500 }).notNull(),
  targetAudience: varchar('target_audience', { length: 32 })
    .$type<AnnouncementAudience>()
    .notNull()
    .default('ALL'),
  deepLinkPath: varchar('deep_link_path', { length: 160 }),
  recipientsCount: integer('recipients_count').notNull().default(0),
  sentAt: timestamptz('sent_at').notNull().defaultNow(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const platformSystemSettings = pgTable('platform_system_settings', {
  key: varchar('key', { length: 64 }).primaryKey(),
  valueJson: jsonb('value_json').$type<unknown>().notNull(),
  description: varchar('description', { length: 240 }),
  updatedByAdminId: uuid('updated_by_admin_id').references(() => users.id),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});
