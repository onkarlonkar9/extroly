import { z } from 'zod';
import { MODERATION_RESOLVE_DECISIONS, REPORT_REASONS, REPORT_TARGET_TYPES } from '../enums.js';
import { VALIDATION_LIMITS } from '../envelopes.js';
import { UuidSchema, sanitizedTextSchema } from './zod-helpers.js';

export const CreateReportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: UuidSchema,
  reason: z.enum(REPORT_REASONS),
  details: sanitizedTextSchema({
    max: VALIDATION_LIMITS.REPORT_DETAILS_MAX,
    multiline: true,
    label: 'Report details',
  }).optional(),
  alsoBlockUser: z.boolean().default(false),
  attachmentAssetIds: z.array(UuidSchema).max(3).optional(),
  priorityOverride: z.literal('P0').optional(),
});
export type CreateReportInput = z.infer<typeof CreateReportSchema>;

export const BlockUserSchema = z.object({
  blockedUserId: UuidSchema,
});
export type BlockUserInput = z.infer<typeof BlockUserSchema>;

export const ResolveModerationReportSchema = z.object({
  decision: z.enum(MODERATION_RESOLVE_DECISIONS),
  reason: sanitizedTextSchema({
    min: 5,
    max: VALIDATION_LIMITS.MODERATION_REASON_MAX,
    multiline: true,
    label: 'Moderation reason',
  }),
  resolutionNoteForReporter: sanitizedTextSchema({
    min: 5,
    max: VALIDATION_LIMITS.REPORTER_RESOLUTION_NOTE_MAX,
    multiline: true,
    label: 'Resolution note',
  }),
  suspensionHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 365)
    .optional(),
});
export type ResolveModerationReportInput = z.infer<typeof ResolveModerationReportSchema>;
