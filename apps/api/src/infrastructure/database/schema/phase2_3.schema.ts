import type {
  ActivityInvitationStatus,
  ActivityInviteAccessMode,
  AnnouncementAudience,
  BookingStatus,
  CommunityInviteStatus,
  CommunityJoinRequestStatus,
  ExperienceSessionStatus,
  InviteType,
  KudosBadge,
  PaymentMethod,
  PayoutMethod,
  PayoutStatus,
  ReferralRewardStatus,
  ReferralRewardType,
  ReviewModerationStatus,
  SpontaneousMoodTag,
  SpontaneousStatus,
  SupportTicketCategory,
  SupportTicketStatus,
  VerificationDocType,
  VerificationStatus,
  VerificationType,
} from '@extroly/contracts';
import {
  boolean,
  doublePrecision,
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
import { geometryPointColumn } from '../spatial';
import { activities, communities } from './activities.schema';
import { mediaAssets, users } from './identity.schema';
import { neighborhoods } from './reference.schema';
import { reports } from './safety.schema';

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
  note: text('note'),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  locationGeometry: geometryPointColumn('location_geometry'),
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
  accessMode: varchar('access_mode', { length: 24 })
    .$type<ActivityInviteAccessMode>()
    .notNull()
    .default('APPROVAL_REQUIRED'),
  maxUses: integer('max_uses').notNull().default(25),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: timestamptz('expires_at'),
  revokedAt: timestamptz('revoked_at'),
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
  activityJoinedAt: timestamptz('activity_joined_at'),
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
  providerSignature: varchar('provider_signature', { length: 160 }),
  sessionId: uuid('session_id').references(() => experienceSessions.id, { onDelete: 'set null' }),
  status: varchar('status', { length: 24 })
    .$type<BookingStatus>()
    .notNull()
    .default('PENDING_PAYMENT'),
  bookingCode: varchar('booking_code', { length: 20 }).notNull(),
  refundReason: varchar('refund_reason', { length: 300 }),
  refundAmountInr: integer('refund_amount_inr'),
  providerRefundId: varchar('provider_refund_id', { length: 120 }),
  providerRefundStatus: varchar('provider_refund_status', { length: 20 })
    .$type<'NONE' | 'PENDING' | 'PROCESSED' | 'FAILED' | 'UNVERIFIED'>()
    .notNull()
    .default('NONE'),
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

export const userLegalConsents = pgTable('user_legal_consents', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tosVersion: varchar('tos_version', { length: 32 }).notNull(),
  privacyVersion: varchar('privacy_version', { length: 32 }).notNull(),
  safetyGuidelinesAccepted: boolean('safety_guidelines_accepted').notNull().default(true),
  weeklyDigestOptIn: boolean('weekly_digest_opt_in').notNull().default(false),
  sourceScreen: varchar('source_screen', { length: 48 }).notNull().default('sign_up'),
  acceptedAt: timestamptz('accepted_at').notNull().defaultNow(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  category: varchar('category', { length: 32 }).$type<SupportTicketCategory>().notNull(),
  subject: varchar('subject', { length: 120 }).notNull(),
  message: varchar('message', { length: 1500 }).notNull(),
  contactEmail: varchar('contact_email', { length: 255 }),
  status: varchar('status', { length: 24 })
    .$type<SupportTicketStatus>()
    .notNull()
    .default('OPEN'),
  resolutionNote: varchar('resolution_note', { length: 500 }),
  resolvedAt: timestamptz('resolved_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const reportAttachments = pgTable('report_attachments', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .notNull()
    .references(() => reports.id, { onDelete: 'cascade' }),
  mediaAssetId: uuid('media_asset_id')
    .notNull()
    .references(() => mediaAssets.id, { onDelete: 'cascade' }),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const activityInvitations = pgTable('activity_invitations', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  inviterUserId: uuid('inviter_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  inviteeUserId: uuid('invitee_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  message: varchar('message', { length: 240 }),
  status: varchar('status', { length: 20 })
    .$type<ActivityInvitationStatus>()
    .notNull()
    .default('PENDING'),
  respondedAt: timestamptz('responded_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const communityJoinRequests = pgTable('community_join_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  communityId: uuid('community_id')
    .notNull()
    .references(() => communities.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  introNote: varchar('intro_note', { length: 280 }),
  status: varchar('status', { length: 20 })
    .$type<CommunityJoinRequestStatus>()
    .notNull()
    .default('PENDING'),
  reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewedAt: timestamptz('reviewed_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const communityInvites = pgTable('community_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  communityId: uuid('community_id')
    .notNull()
    .references(() => communities.id, { onDelete: 'cascade' }),
  inviterUserId: uuid('inviter_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  inviteeUserId: uuid('invitee_user_id').references(() => users.id, { onDelete: 'cascade' }),
  code: varchar('code', { length: 24 }).notNull(),
  status: varchar('status', { length: 20 })
    .$type<CommunityInviteStatus>()
    .notNull()
    .default('PENDING'),
  expiresAt: timestamptz('expires_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const moderationCaseNotes = pgTable('moderation_case_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .notNull()
    .references(() => reports.id, { onDelete: 'cascade' }),
  authorModeratorId: uuid('author_moderator_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  note: varchar('note', { length: 600 }).notNull(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const experienceSessions = pgTable('experience_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id')
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 100 }).notNull(),
  startTime: timestamptz('start_time').notNull(),
  endTime: timestamptz('end_time').notNull(),
  capacity: smallint('capacity').notNull(),
  bookedCount: smallint('booked_count').notNull().default(0),
  priceInr: integer('price_inr').notNull(),
  status: varchar('status', { length: 20 })
    .$type<ExperienceSessionStatus>()
    .notNull()
    .default('SCHEDULED'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const referralRewards = pgTable('referral_rewards', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  inviteRedemptionId: uuid('invite_redemption_id').references(() => friendInviteRedemptions.id, {
    onDelete: 'set null',
  }),
  rewardTitle: varchar('reward_title', { length: 120 }).notNull(),
  rewardType: varchar('reward_type', { length: 24 }).$type<ReferralRewardType>().notNull(),
  amountInr: integer('amount_inr').notNull().default(0),
  status: varchar('status', { length: 20 })
    .$type<ReferralRewardStatus>()
    .notNull()
    .default('EARNED'),
  earnedAt: timestamptz('earned_at').notNull().defaultNow(),
  redeemedAt: timestamptz('redeemed_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});
