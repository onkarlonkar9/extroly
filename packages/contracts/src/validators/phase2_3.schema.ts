import { z } from 'zod';
import { parseStrictIsoDate } from '../utils/sanitize.js';
import {
  ACTIVITY_INVITE_ACCESS_MODES,
  ACTIVITY_VISIBILITIES,
  ANNOUNCEMENT_AUDIENCES,
  CLIENT_PLATFORMS,
  COMMUNITY_MEMBER_ROLES,
  COMMUNITY_STATUSES,
  COMMUNITY_VISIBILITIES,
  INVITE_TYPES,
  KUDOS_BADGES,
  PAYMENT_METHODS,
  PAYOUT_METHODS,
  REFUND_POLICIES,
  REVIEW_MODERATION_STATUSES,
  SPONTANEOUS_MOOD_TAGS,
  SUPPORT_TICKET_CATEGORIES,
  USER_ROLES,
  USER_STATUSES,
  VERIFICATION_DOC_TYPES,
  VERIFICATION_TYPES,
} from '../enums.js';
import { NormalizedEmailSchema, UuidSchema, sanitizedTextSchema } from './zod-helpers.js';

export const GoogleOAuthLoginSchema = z
  .object({
    idToken: z.string().trim().min(10).max(4096).optional(),
    email: NormalizedEmailSchema.optional(),
    fullName: sanitizedTextSchema({ min: 2, max: 60, label: 'Full name' }).optional(),
    dob: z
      .string()
      .trim()
      .refine(
        (value) => parseStrictIsoDate(value) !== null,
        'Date of birth must be a valid calendar date in YYYY-MM-DD format.',
      )
      .optional(),
    acceptedTerms: z.literal(true).optional(),
    safetyGuidelinesAccepted: z.literal(true).optional(),
    weeklyDigestOptIn: z.boolean().optional(),
    platform: z.enum(CLIENT_PLATFORMS).default('UNKNOWN'),
    deviceName: sanitizedTextSchema({ max: 80, label: 'Device name' }).optional(),
  })
  .refine((data) => Boolean(data.idToken || data.email), {
    path: ['idToken'],
    message: 'Either a Google ID token or dev-mode email is required.',
  });
export type GoogleOAuthLoginInput = z.infer<typeof GoogleOAuthLoginSchema>;

export const CreateSpontaneousSchema = z.object({
  neighborhoodId: UuidSchema.optional(),
  moodTag: z.enum(SPONTANEOUS_MOOD_TAGS).default('coffee'),
  durationMinutes: z.number().int().min(30).max(360).default(90),
  note: sanitizedTextSchema({ max: 280, multiline: true, label: 'Availability note' }).optional(),
  lat: z.number().min(18.0).max(19.0).optional(),
  lng: z.number().min(73.0).max(74.5).optional(),
});
export type CreateSpontaneousInput = z.infer<typeof CreateSpontaneousSchema>;

export const CreateFriendInviteSchema = z.object({
  inviteType: z.enum(INVITE_TYPES).default('QR_CODE'),
  targetActivityId: UuidSchema.optional(),
  maxUses: z.number().int().min(1).max(500).default(25),
});
export type CreateFriendInviteInput = z.infer<typeof CreateFriendInviteSchema>;

export const CheckInActivitySchema = z.object({
  code: z.string().trim().min(4).max(12).optional(),
  method: z.enum(['CODE', 'QR', 'HOST']).default('CODE'),
});
export type CheckInActivityInput = z.infer<typeof CheckInActivitySchema>;

export const UpdateActivityVisibilitySchema = z.object({
  visibility: z.enum(ACTIVITY_VISIBILITIES),
  waitlistEnabled: z.boolean().optional(),
});
export type UpdateActivityVisibilityInput = z.infer<typeof UpdateActivityVisibilitySchema>;

export const CreateSavedCollectionSchema = z.object({
  name: sanitizedTextSchema({ min: 1, max: 64, label: 'Collection name' }),
  description: sanitizedTextSchema({ max: 200, label: 'Description' }).optional(),
  coverIcon: z.string().trim().min(1).max(40).default('bookmark'),
});
export type CreateSavedCollectionInput = z.infer<typeof CreateSavedCollectionSchema>;

export const CreateCommunityPostSchema = z.object({
  title: sanitizedTextSchema({ min: 2, max: 120, label: 'Post title' }).optional(),
  body: sanitizedTextSchema({ min: 1, max: 1200, multiline: true, label: 'Post body' }),
});
export type CreateCommunityPostInput = z.infer<typeof CreateCommunityPostSchema>;

export const CreateCommunityCommentSchema = z.object({
  body: sanitizedTextSchema({ min: 1, max: 600, multiline: true, label: 'Comment' }),
});
export type CreateCommunityCommentInput = z.infer<typeof CreateCommunityCommentSchema>;

export const CreateCommunitySchema = z.object({
  name: sanitizedTextSchema({ min: 3, max: 80, label: 'Community name' }),
  description: sanitizedTextSchema({ min: 10, max: 600, multiline: true, label: 'Description' }),
  rulesText: sanitizedTextSchema({
    min: 10,
    max: 1000,
    multiline: true,
    label: 'Community rules',
  }).default('Meet at public Pune venues. Treat every member with respect.'),
  categoryId: UuidSchema,
  neighborhoodId: UuidSchema.nullable().optional(),
  joinPolicy: z.enum(['OPEN', 'APPROVAL_REQUIRED']).default('OPEN'),
  visibility: z.enum(COMMUNITY_VISIBILITIES).default('PUBLIC'),
  maxMembers: z.number().int().min(2).max(500).nullable().optional(),
  coverAssetId: UuidSchema.nullable().optional(),
  memberUserIds: z.array(UuidSchema).max(50).optional(),
  adminUserIds: z.array(UuidSchema).max(10).optional(),
});
export type CreateCommunityInput = z.infer<typeof CreateCommunitySchema>;

export const CreateExperienceBookingSchema = z.object({
  activityId: UuidSchema,
  sessionId: UuidSchema.optional(),
  seats: z.number().int().min(1).max(10).default(1),
  paymentMethod: z.enum(PAYMENT_METHODS).default('UPI'),
});
export type CreateExperienceBookingInput = z.infer<typeof CreateExperienceBookingSchema>;

export const ConfirmExperienceBookingSchema = z.object({
  providerOrderId: z.string().trim().min(4).max(120).optional(),
  providerPaymentId: z.string().trim().min(4).max(120).optional(),
  providerSignature: z.string().trim().min(8).max(160).optional(),
  simulateFailure: z.boolean().optional(),
});
export type ConfirmExperienceBookingInput = z.infer<typeof ConfirmExperienceBookingSchema>;

export const CreateExperienceSessionSchema = z.object({
  title: sanitizedTextSchema({ min: 2, max: 100, label: 'Session title' }),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  capacity: z.number().int().min(2).max(100),
  priceInr: z.number().int().min(0).max(50000),
});
export type CreateExperienceSessionInput = z.infer<typeof CreateExperienceSessionSchema>;

export const HostGuestCheckInSchema = z.object({
  guestUserId: UuidSchema,
});
export type HostGuestCheckInInput = z.infer<typeof HostGuestCheckInSchema>;

export const RequestBookingRefundSchema = z.object({
  reason: sanitizedTextSchema({ min: 4, max: 300, multiline: true, label: 'Refund reason' }),
});
export type RequestBookingRefundInput = z.infer<typeof RequestBookingRefundSchema>;

export const UpsertPayoutAccountSchema = z
  .object({
    method: z.enum(PAYOUT_METHODS),
    upiId: z.string().trim().min(4).max(100).optional(),
    bankAccountLast4: z.string().trim().regex(/^\d{4}$/, 'Last 4 digits required.').optional(),
    bankIfsc: z.string().trim().min(8).max(20).optional(),
    accountHolderName: sanitizedTextSchema({ min: 2, max: 120, label: 'Account holder name' }),
  })
  .refine(
    (data) =>
      (data.method === 'UPI' && Boolean(data.upiId)) ||
      (data.method === 'BANK_ACCOUNT' && Boolean(data.bankAccountLast4 && data.bankIfsc)),
    { message: 'Complete UPI ID or bank account details for payouts.' },
  );
export type UpsertPayoutAccountInput = z.infer<typeof UpsertPayoutAccountSchema>;

export const CreateActivityReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: sanitizedTextSchema({ max: 600, multiline: true, label: 'Review comment' }).optional(),
  kudosTags: z.array(z.enum(KUDOS_BADGES)).max(5).default([]),
});
export type CreateActivityReviewInput = z.infer<typeof CreateActivityReviewSchema>;

export const CreateGroupKudosSchema = z.object({
  toUserId: UuidSchema,
  badge: z.enum(KUDOS_BADGES),
  note: sanitizedTextSchema({ max: 200, label: 'Kudos note' }).optional(),
});
export type CreateGroupKudosInput = z.infer<typeof CreateGroupKudosSchema>;

export const SubmitVerificationSchema = z.object({
  verificationType: z.enum(VERIFICATION_TYPES).default('IDENTITY_KYC'),
  documentType: z.enum(VERIFICATION_DOC_TYPES),
  documentLast4: z.string().trim().regex(/^[A-Za-z0-9]{4}$/, 'Last 4 characters required.'),
  documentAssetId: UuidSchema.optional(),
  selfieAssetId: UuidSchema.optional(),
  notes: sanitizedTextSchema({ max: 500, multiline: true, label: 'Notes' }).optional(),
});
export type SubmitVerificationInput = z.infer<typeof SubmitVerificationSchema>;

export const ReviewVerificationDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: sanitizedTextSchema({ max: 300, label: 'Rejection reason' }).optional(),
});
export type ReviewVerificationDecisionInput = z.infer<typeof ReviewVerificationDecisionSchema>;

export const AdminUserActionSchema = z.object({
  status: z.enum(USER_STATUSES).optional(),
  role: z.enum(USER_ROLES).optional(),
  reason: sanitizedTextSchema({ min: 3, max: 240, label: 'Reason' }),
  suspendHours: z.number().int().min(1).max(8760).optional(),
});
export type AdminUserActionInput = z.infer<typeof AdminUserActionSchema>;

export const AdminReviewModerationSchema = z.object({
  moderationStatus: z.enum(REVIEW_MODERATION_STATUSES),
  reason: sanitizedTextSchema({ max: 240, label: 'Moderation note' }).optional(),
});
export type AdminReviewModerationInput = z.infer<typeof AdminReviewModerationSchema>;

export const AdminAnnouncementSchema = z.object({
  title: sanitizedTextSchema({ min: 2, max: 120, label: 'Announcement title' }),
  body: sanitizedTextSchema({ min: 5, max: 500, multiline: true, label: 'Announcement body' }),
  targetAudience: z.enum(ANNOUNCEMENT_AUDIENCES).default('ALL'),
  deepLinkPath: z.string().trim().max(160).optional(),
});
export type AdminAnnouncementInput = z.infer<typeof AdminAnnouncementSchema>;

export const AdminUpdateSettingSchema = z.object({
  key: z.string().trim().min(1).max(64),
  valueJson: z.unknown(),
});
export type AdminUpdateSettingInput = z.infer<typeof AdminUpdateSettingSchema>;

export const PaidExperienceFieldsSchema = z.object({
  isPaidExperience: z.boolean().optional(),
  refundPolicy: z.enum(REFUND_POLICIES).optional(),
  visibility: z.enum(ACTIVITY_VISIBILITIES).optional(),
  waitlistEnabled: z.boolean().optional(),
});
export type PaidExperienceFieldsInput = z.infer<typeof PaidExperienceFieldsSchema>;

export const RecordLegalConsentSchema = z.object({
  tosVersion: z.string().trim().min(1).max(32).default('2026-01'),
  privacyVersion: z.string().trim().min(1).max(32).default('2026-01'),
  safetyGuidelinesAccepted: z.literal(true),
  weeklyDigestOptIn: z.boolean().default(false),
  sourceScreen: z.string().trim().min(1).max(48).default('sign_up'),
});
export type RecordLegalConsentInput = z.infer<typeof RecordLegalConsentSchema>;

export const CreateSupportTicketSchema = z.object({
  category: z.enum(SUPPORT_TICKET_CATEGORIES),
  subject: sanitizedTextSchema({ min: 3, max: 120, label: 'Subject' }),
  message: sanitizedTextSchema({ min: 10, max: 1500, multiline: true, label: 'Message' }),
  contactEmail: NormalizedEmailSchema.optional(),
});
export type CreateSupportTicketInput = z.infer<typeof CreateSupportTicketSchema>;

export const CreateActivityInvitationSchema = z.object({
  inviteeUserId: UuidSchema,
  message: sanitizedTextSchema({ max: 240, multiline: true, label: 'Invitation message' }).optional(),
});
export type CreateActivityInvitationInput = z.infer<typeof CreateActivityInvitationSchema>;

export const CreateCommunityJoinRequestSchema = z.object({
  introNote: sanitizedTextSchema({ max: 280, multiline: true, label: 'Introduction note' }).optional(),
});
export type CreateCommunityJoinRequestInput = z.infer<typeof CreateCommunityJoinRequestSchema>;

export const ReviewCommunityJoinRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
});
export type ReviewCommunityJoinRequestInput = z.infer<typeof ReviewCommunityJoinRequestSchema>;

export const CreateModerationCaseNoteSchema = z.object({
  note: sanitizedTextSchema({ min: 2, max: 600, multiline: true, label: 'Case note' }),
});
export type CreateModerationCaseNoteInput = z.infer<typeof CreateModerationCaseNoteSchema>;

export const UpdateCommunitySchema = z.object({
  name: sanitizedTextSchema({ min: 3, max: 80, label: 'Community name' }).optional(),
  description: sanitizedTextSchema({
    min: 10,
    max: 600,
    multiline: true,
    label: 'Description',
  }).optional(),
  rulesText: sanitizedTextSchema({
    min: 10,
    max: 1000,
    multiline: true,
    label: 'Community rules',
  }).optional(),
  joinPolicy: z.enum(['OPEN', 'APPROVAL_REQUIRED']).optional(),
  visibility: z.enum(COMMUNITY_VISIBILITIES).optional(),
  maxMembers: z.number().int().min(2).max(500).nullable().optional(),
  isOpenForJoining: z.boolean().optional(),
  status: z.enum(COMMUNITY_STATUSES).optional(),
  categoryId: UuidSchema.optional(),
  neighborhoodId: UuidSchema.nullable().optional(),
  coverAssetId: UuidSchema.nullable().optional(),
});
export type UpdateCommunityInput = z.infer<typeof UpdateCommunitySchema>;

export const UpdateCommunityMemberRoleSchema = z.object({
  userId: UuidSchema,
  role: z.enum(COMMUNITY_MEMBER_ROLES),
});
export type UpdateCommunityMemberRoleInput = z.infer<typeof UpdateCommunityMemberRoleSchema>;

export const AddCommunityMembersSchema = z.object({
  userIds: z.array(UuidSchema).min(1).max(30),
  role: z.enum(COMMUNITY_MEMBER_ROLES).default('MEMBER'),
});
export type AddCommunityMembersInput = z.infer<typeof AddCommunityMembersSchema>;

export const TransferCommunityOwnershipSchema = z.object({
  newAdminUserId: UuidSchema,
});
export type TransferCommunityOwnershipInput = z.infer<typeof TransferCommunityOwnershipSchema>;

export const RespondInvitationSchema = z.object({
  decision: z.enum(['ACCEPTED', 'DECLINED']),
});
export type RespondInvitationInput = z.infer<typeof RespondInvitationSchema>;

export const CreateActivityInviteLinkSchema = z.object({
  accessMode: z.enum(ACTIVITY_INVITE_ACCESS_MODES).default('APPROVAL_REQUIRED'),
  maxUses: z.number().int().min(1).max(200).default(25),
  expiresInHours: z.number().int().min(1).max(720).default(168),
});
export type CreateActivityInviteLinkInput = z.infer<typeof CreateActivityInviteLinkSchema>;

export const AddActivityMembersSchema = z.object({
  userIds: z.array(UuidSchema).min(1).max(30),
  mode: z.enum(['ADD_DIRECTLY', 'INVITE']).default('INVITE'),
  message: sanitizedTextSchema({ max: 240, multiline: true, label: 'Invitation note' }).optional(),
});
export type AddActivityMembersInput = z.infer<typeof AddActivityMembersSchema>;

export const CreateGroupAnnouncementSchema = z.object({
  body: sanitizedTextSchema({ min: 2, max: 600, multiline: true, label: 'Announcement' }),
});
export type CreateGroupAnnouncementInput = z.infer<typeof CreateGroupAnnouncementSchema>;

export const CreateCommunityInviteSchema = z.object({
  inviteeUserId: UuidSchema.optional(),
});
export type CreateCommunityInviteInput = z.infer<typeof CreateCommunityInviteSchema>;
