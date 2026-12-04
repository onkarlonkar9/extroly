import { z } from 'zod';
import {
  ACTIVITY_VISIBILITIES,
  ANNOUNCEMENT_AUDIENCES,
  CLIENT_PLATFORMS,
  INVITE_TYPES,
  KUDOS_BADGES,
  PAYMENT_METHODS,
  PAYOUT_METHODS,
  REFUND_POLICIES,
  REVIEW_MODERATION_STATUSES,
  SPONTANEOUS_MOOD_TAGS,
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
  rulesText: sanitizedTextSchema({ min: 10, max: 1000, multiline: true, label: 'Community rules' }),
  categoryId: UuidSchema,
  neighborhoodId: UuidSchema.nullable().optional(),
  joinPolicy: z.enum(['OPEN', 'APPROVAL_REQUIRED']).default('OPEN'),
});
export type CreateCommunityInput = z.infer<typeof CreateCommunitySchema>;

export const CreateExperienceBookingSchema = z.object({
  activityId: UuidSchema,
  seats: z.number().int().min(1).max(10).default(1),
  paymentMethod: z.enum(PAYMENT_METHODS).default('UPI'),
});
export type CreateExperienceBookingInput = z.infer<typeof CreateExperienceBookingSchema>;

export const ConfirmExperienceBookingSchema = z.object({
  providerPaymentId: z.string().trim().min(4).max(120).optional(),
  simulateFailure: z.boolean().optional(),
});
export type ConfirmExperienceBookingInput = z.infer<typeof ConfirmExperienceBookingSchema>;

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
