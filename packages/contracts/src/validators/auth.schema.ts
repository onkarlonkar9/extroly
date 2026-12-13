import { z } from 'zod';
import {
  AVAILABILITY_SLOTS,
  CLIENT_PLATFORMS,
  COMFORT_TAGS,
  OTP_PURPOSES,
  PREFERRED_GROUP_SIZES,
  PROFILE_VISIBILITIES,
} from '../enums.js';
import { VALIDATION_LIMITS } from '../envelopes.js';
import { ageIsAtLeast18InIst, parseStrictIsoDate } from '../utils/sanitize.js';
import {
  DiscoveryRadiusSchema,
  DisplayNameSchema,
  NormalizedEmailSchema,
  OtpCodeSchema,
  PasswordSchema,
  PuneLatSchema,
  PuneLngSchema,
  UuidSchema,
  sanitizedTextSchema,
} from './zod-helpers.js';

const DobFormatSchema = z
  .string()
  .trim()
  .refine(
    (value) => parseStrictIsoDate(value) !== null,
    'Date of birth must be a valid calendar date in YYYY-MM-DD format.',
  );

const registerShape = {
  fullName: DisplayNameSchema,
  email: NormalizedEmailSchema,
  password: PasswordSchema,
  dob: DobFormatSchema,
  neighborhoodId: UuidSchema,
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Terms of Service and Privacy Policy.' }),
  }),
  safetyGuidelinesAccepted: z.boolean().optional(),
  weeklyDigestOptIn: z.boolean().optional(),
};

/**
 * Server-side request shape: validates the DOB format only. The API applies the 18+ rule
 * itself so it can answer `422 AGE_UNDER_18` (BACKEND_SCHEMA_API §12 Example 1) rather than
 * a generic `400 VALIDATION_ERROR`.
 */
export const AuthRegisterRequestSchema = z.object(registerShape);
export type AuthRegisterRequestInput = z.infer<typeof AuthRegisterRequestSchema>;

/**
 * Factory creating AuthRegisterSchema with an injectable clock for deterministic IST 18+ unit tests.
 * Mobile forms use this full schema so under-18 users are stopped before any request is sent.
 */
export function createAuthRegisterSchema(now: () => Date = () => new Date()) {
  return z.object({
    ...registerShape,
    dob: DobFormatSchema.refine(
      (value) => ageIsAtLeast18InIst(value, now()),
      'Extroly requires members to be at least 18 years old.',
    ),
  });
}

export const AuthRegisterSchema = createAuthRegisterSchema();
export type AuthRegisterInput = z.infer<typeof AuthRegisterSchema>;

export const VerifyOtpSchema = z.object({
  email: NormalizedEmailSchema,
  otp: OtpCodeSchema,
  deviceName: sanitizedTextSchema({ max: 80, label: 'Device name' }).optional(),
  platform: z.enum(CLIENT_PLATFORMS),
});
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;

export const ResendOtpSchema = z.object({
  email: NormalizedEmailSchema,
  purpose: z.enum(OTP_PURPOSES),
});
export type ResendOtpInput = z.infer<typeof ResendOtpSchema>;

export const LoginSchema = z.object({
  email: NormalizedEmailSchema,
  password: z.string().min(1, 'Password is required.').max(VALIDATION_LIMITS.PASSWORD_MAX),
  deviceName: sanitizedTextSchema({ max: 80, label: 'Device name' }).optional(),
  platform: z.enum(CLIENT_PLATFORMS),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshSessionSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token is required.'),
});
export type RefreshSessionInput = z.infer<typeof RefreshSessionSchema>;

export const LogoutSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token is required.'),
  pushToken: z.string().trim().min(1).max(VALIDATION_LIMITS.PUSH_TOKEN_MAX).optional(),
});
export type LogoutInput = z.infer<typeof LogoutSchema>;

export const ForgotPasswordSchema = z.object({
  email: NormalizedEmailSchema,
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  email: NormalizedEmailSchema,
  otp: OtpCodeSchema,
  newPassword: PasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required.')
      .max(VALIDATION_LIMITS.PASSWORD_MAX),
    newPassword: PasswordSchema,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from your current password.',
  });
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const DeleteAccountSchema = z.object({
  password: z
    .string()
    .min(1, 'Password confirmation is required.')
    .max(VALIDATION_LIMITS.PASSWORD_MAX),
  reason: sanitizedTextSchema({
    max: VALIDATION_LIMITS.ACCOUNT_DELETION_REASON_MAX,
    multiline: true,
    label: 'Deletion reason',
  }).optional(),
});
export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;

export const UpdateProfileSchema = z.object({
  displayName: DisplayNameSchema.optional(),
  bio: sanitizedTextSchema({
    max: VALIDATION_LIMITS.BIO_MAX,
    multiline: true,
    label: 'Bio',
  })
    .nullable()
    .optional(),
  avatarAssetId: UuidSchema.nullable().optional(),
  neighborhoodId: UuidSchema.optional(),
  discoveryRadiusKm: DiscoveryRadiusSchema.optional(),
  profileVisibility: z.enum(PROFILE_VISIBILITIES).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const UpdateProfilePreferencesSchema = z.object({
  preferredGroupSize: z.enum(PREFERRED_GROUP_SIZES).optional(),
  comfortTags: z.array(z.enum(COMFORT_TAGS)).max(COMFORT_TAGS.length).optional(),
  availabilitySlots: z.array(z.enum(AVAILABILITY_SLOTS)).max(AVAILABILITY_SLOTS.length).optional(),
});
export type UpdateProfilePreferencesInput = z.infer<typeof UpdateProfilePreferencesSchema>;

export const ReplaceInterestsSchema = z.object({
  interestIds: z
    .array(UuidSchema)
    .min(
      VALIDATION_LIMITS.INTERESTS_MIN,
      `Select at least ${VALIDATION_LIMITS.INTERESTS_MIN} interests.`,
    )
    .max(
      VALIDATION_LIMITS.INTERESTS_MAX,
      `Select at most ${VALIDATION_LIMITS.INTERESTS_MAX} interests.`,
    )
    .refine((ids) => new Set(ids).size === ids.length, 'Interest selections must be unique.'),
});
export type ReplaceInterestsInput = z.infer<typeof ReplaceInterestsSchema>;

export const ResolveNeighborhoodSchema = z.object({
  lat: PuneLatSchema,
  lng: PuneLngSchema,
});
export type ResolveNeighborhoodInput = z.infer<typeof ResolveNeighborhoodSchema>;
