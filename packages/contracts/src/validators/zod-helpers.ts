import { z } from 'zod';
import { PUNE_BBOX, VALIDATION_LIMITS } from '../envelopes.js';
import { DISCOVERY_RADIUS_OPTIONS, type DiscoveryRadiusKm } from '../enums.js';
import { sanitizePlainText } from '../utils/sanitize.js';

export const UuidSchema = z.string().uuid();

export const NormalizedEmailSchema = z
  .string()
  .transform((value) => sanitizePlainText(value).toLowerCase())
  .pipe(
    z
      .string()
      .min(VALIDATION_LIMITS.EMAIL_MIN, 'Email is too short.')
      .max(VALIDATION_LIMITS.EMAIL_MAX, 'Email exceeds maximum length.')
      .email('Please enter a valid email address.'),
  );

export const PasswordSchema = z
  .string()
  .min(
    VALIDATION_LIMITS.PASSWORD_MIN,
    `Password must be at least ${VALIDATION_LIMITS.PASSWORD_MIN} characters.`,
  )
  .max(
    VALIDATION_LIMITS.PASSWORD_MAX,
    `Password cannot exceed ${VALIDATION_LIMITS.PASSWORD_MAX} characters.`,
  )
  .refine(
    (value) => /[A-Za-z]/.test(value) && /[\d\W_]/.test(value),
    'Password must include at least one letter and one number or symbol.',
  );

export const OtpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Verification code must be exactly 6 digits.');

export const DiscoveryRadiusSchema: z.ZodType<DiscoveryRadiusKm> = z.union([
  z.literal(DISCOVERY_RADIUS_OPTIONS[0]),
  z.literal(DISCOVERY_RADIUS_OPTIONS[1]),
  z.literal(DISCOVERY_RADIUS_OPTIONS[2]),
  z.literal(DISCOVERY_RADIUS_OPTIONS[3]),
]);

export const PuneLatSchema = z
  .number()
  .min(PUNE_BBOX.minLat, 'Latitude must be within the Pune launch region.')
  .max(PUNE_BBOX.maxLat, 'Latitude must be within the Pune launch region.');

export const PuneLngSchema = z
  .number()
  .min(PUNE_BBOX.minLng, 'Longitude must be within the Pune launch region.')
  .max(PUNE_BBOX.maxLng, 'Longitude must be within the Pune launch region.');

export interface SanitizedFieldConfig {
  min?: number;
  max: number;
  multiline?: boolean;
  label: string;
}

/** Build a Zod schema that strips HTML/control chars and enforces clean character bounds. */
export function sanitizedTextSchema(config: SanitizedFieldConfig) {
  const { min = 0, max, multiline = false, label } = config;
  const inner =
    min > 0
      ? z
          .string()
          .min(min, `${label} must be at least ${min} character${min === 1 ? '' : 's'}.`)
          .max(max, `${label} cannot exceed ${max} characters.`)
      : z.string().max(max, `${label} cannot exceed ${max} characters.`);

  return z
    .string()
    .transform((value) => sanitizePlainText(value, { multiline }))
    .pipe(inner);
}

export const DisplayNameSchema = sanitizedTextSchema({
  min: VALIDATION_LIMITS.DISPLAY_NAME_MIN,
  max: VALIDATION_LIMITS.DISPLAY_NAME_MAX,
  label: 'Display name',
}).refine(
  (value) => !/https?:\/\/|www\.|@/i.test(value),
  'Display name cannot contain URLs or handles.',
);
