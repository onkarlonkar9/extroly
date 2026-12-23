import { z } from 'zod';
import {
  ACTIVITY_VIBE_TAGS,
  ACTIVITY_VISIBILITIES,
  COST_TYPES,
  CREATABLE_ACTIVITY_STATUSES,
  EXPLORE_COST_FILTERS,
  EXPLORE_DATE_WINDOWS,
  EXPLORE_JOIN_RULE_FILTERS,
  EXPLORE_SORTS,
  FEEDBACK_DID_HAPPEN_OPTIONS,
  FEEDBACK_MATCH_OPTIONS,
  FEEDBACK_WELCOMING_OPTIONS,
  HOST_ATTENDANCE_MARKS,
  HOST_CANCELLATION_REASONS,
  JOIN_RULES,
  PARTICIPANT_REMOVAL_REASONS,
  RECURRENCE_RULES,
  REFUND_POLICIES,
  SKILL_LEVELS,
} from '../enums.js';
import { CursorPaginationQuerySchema, VALIDATION_LIMITS } from '../envelopes.js';
import { containsResidentialKeywords } from '../utils/sanitize.js';
import {
  DiscoveryRadiusSchema,
  PuneLatSchema,
  PuneLngSchema,
  UuidSchema,
  sanitizedTextSchema,
} from './zod-helpers.js';

export interface ActivityBoundsOptions {
  isSeedAdmin?: boolean;
  /** The API maps these business rules to domain errors after authorization checks. */
  deferVenueAndScheduleValidation?: boolean;
  now?: () => Date;
}

/** Recurrence rule for repeating activities (weekly yoga, etc.). `count` is occurrences; `until` is an ISO date. */
export const RecurrenceRuleSchema = z
  .object({
    rule: z.enum(RECURRENCE_RULES).default('NONE'),
    count: z.number().int().min(2).max(52).nullable().optional(),
    until: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .optional();

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const RESIDENTIAL_CHECK_FIELDS = [
  'title',
  'description',
  'venueName',
  'venueAddress',
  'meetingPointInstructions',
] as const;

/** Validate activity start/end schedule against the 30-min minimum lead and 60-day max horizon. */
export function validateActivityScheduleBounds(
  startTimeIso: string,
  endTimeIso: string | undefined,
  referenceDate: Date = new Date(),
  ctx?: z.RefinementCtx,
): boolean {
  const startMs = Date.parse(startTimeIso);
  if (Number.isNaN(startMs)) {
    ctx?.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startTime'],
      message: 'Start time must be a valid ISO-8601 timestamp.',
    });
    return false;
  }

  let valid = true;
  const minStartMs =
    referenceDate.getTime() + VALIDATION_LIMITS.ACTIVITY_START_MIN_LEAD_MINUTES * MINUTE_MS;
  const maxStartMs = referenceDate.getTime() + VALIDATION_LIMITS.ACTIVITY_START_MAX_DAYS * DAY_MS;

  if (startMs < minStartMs) {
    ctx?.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startTime'],
      message: `Start time must be at least ${VALIDATION_LIMITS.ACTIVITY_START_MIN_LEAD_MINUTES} minutes in the future.`,
    });
    valid = false;
  }

  if (startMs > maxStartMs) {
    ctx?.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startTime'],
      message: `Activities can only be scheduled up to ${VALIDATION_LIMITS.ACTIVITY_START_MAX_DAYS} days ahead.`,
    });
    valid = false;
  }

  if (endTimeIso !== undefined) {
    const endMs = Date.parse(endTimeIso);
    if (Number.isNaN(endMs)) {
      ctx?.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be a valid ISO-8601 timestamp.',
      });
      return false;
    }

    if (endMs <= startMs) {
      ctx?.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be after start time.',
      });
      valid = false;
    }

    const maxDurationMs = VALIDATION_LIMITS.ACTIVITY_MAX_DURATION_HOURS * HOUR_MS;
    if (endMs - startMs > maxDurationMs) {
      ctx?.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: `Activity duration cannot exceed ${VALIDATION_LIMITS.ACTIVITY_MAX_DURATION_HOURS} hours.`,
      });
      valid = false;
    }
  }

  return valid;
}

/**
 * Factory creating CreateActivityBoundsSchema with configurable seed-admin capacity ceiling
 * (2..30 peer vs 2..50 seed community admin) and injectable clock for deterministic tests.
 */
export function createActivityBoundsSchema(options: ActivityBoundsOptions = {}) {
  const { isSeedAdmin = false, now = () => new Date() } = options;
  const deferVenueAndScheduleValidation = options.deferVenueAndScheduleValidation ?? false;
  const maxCap = isSeedAdmin
    ? VALIDATION_LIMITS.ACTIVITY_CAPACITY_ADMIN_MAX
    : VALIDATION_LIMITS.ACTIVITY_CAPACITY_PEER_MAX;

  return z
    .object({
      status: z.enum(CREATABLE_ACTIVITY_STATUSES).default('PUBLISHED'),
      title: sanitizedTextSchema({
        min: VALIDATION_LIMITS.ACTIVITY_TITLE_MIN,
        max: VALIDATION_LIMITS.ACTIVITY_TITLE_MAX,
        label: 'Activity title',
      }),
      categoryId: UuidSchema,
      description: sanitizedTextSchema({
        min: VALIDATION_LIMITS.ACTIVITY_DESCRIPTION_MIN,
        max: VALIDATION_LIMITS.ACTIVITY_DESCRIPTION_MAX,
        multiline: true,
        label: 'Description',
      }),
      guidelines: sanitizedTextSchema({
        max: VALIDATION_LIMITS.ACTIVITY_GUIDELINES_MAX,
        multiline: true,
        label: 'Guidelines',
      }).optional(),
      joinRule: z.enum(JOIN_RULES),
      startTime: z.string().datetime({ offset: true }),
      endTime: z.string().datetime({ offset: true }).optional(),
      neighborhoodId: UuidSchema,
      venueName: sanitizedTextSchema({
        min: VALIDATION_LIMITS.VENUE_NAME_MIN,
        max: VALIDATION_LIMITS.VENUE_NAME_MAX,
        label: 'Venue name',
      }),
      venueAddress: sanitizedTextSchema({
        min: VALIDATION_LIMITS.VENUE_ADDRESS_MIN,
        max: VALIDATION_LIMITS.VENUE_ADDRESS_MAX,
        label: 'Venue address',
      }),
      lat: PuneLatSchema,
      lng: PuneLngSchema,
      meetingPointInstructions: sanitizedTextSchema({
        max: VALIDATION_LIMITS.MEETING_POINT_INSTRUCTIONS_MAX,
        label: 'Meeting point instructions',
      }).optional(),
      isPublicVenueConfirmed: z.literal(true, {
        errorMap: () => ({ message: 'Public venue confirmation is required.' }),
      }),
      maxParticipants: z
        .number()
        .int('Participant capacity must be a whole number.')
        .min(
          VALIDATION_LIMITS.ACTIVITY_CAPACITY_MIN,
          `Minimum capacity is ${VALIDATION_LIMITS.ACTIVITY_CAPACITY_MIN} participants.`,
        )
        .max(maxCap, `Maximum capacity is ${maxCap} participants.`),
      skillLevel: z.enum(SKILL_LEVELS).default('ALL_LEVELS'),
      costType: z.enum(COST_TYPES).default('FREE'),
      costAmountInr: z
        .number()
        .int()
        .min(VALIDATION_LIMITS.COST_AMOUNT_INR_MIN)
        .max(VALIDATION_LIMITS.COST_AMOUNT_INR_MAX)
        .nullable()
        .optional(),
      costNote: sanitizedTextSchema({
        max: VALIDATION_LIMITS.COST_NOTE_MAX,
        label: 'Cost note',
      }).optional(),
      vibeTags: z.array(z.enum(ACTIVITY_VIBE_TAGS)).max(ACTIVITY_VIBE_TAGS.length).optional(),
      coverAssetId: UuidSchema.nullable().optional(),
      communityId: UuidSchema.nullable().optional(),
      visibility: z.enum(ACTIVITY_VISIBILITIES).default('PUBLIC').optional(),
      waitlistEnabled: z.boolean().default(true).optional(),
      isPaidExperience: z.boolean().default(false).optional(),
      refundPolicy: z.enum(REFUND_POLICIES).default('FLEXIBLE_24H').optional(),
      recurrence: RecurrenceRuleSchema,
    })
    .superRefine((data, ctx) => {
      if (!deferVenueAndScheduleValidation) {
        for (const field of RESIDENTIAL_CHECK_FIELDS) {
          const value = data[field];
          if (typeof value === 'string' && value.length > 0 && containsResidentialKeywords(value)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [field],
              message:
                'RESIDENTIAL_VENUE_DETECTED: Private homes, flats, or PGs are not permitted. Choose a public cafe, park, or venue.',
            });
          }
        }
      }

      if (!deferVenueAndScheduleValidation) {
        validateActivityScheduleBounds(data.startTime, data.endTime, now(), ctx);
      }

      if (data.costType === 'SHARED_VENUE') {
        const hasAmount = data.costAmountInr !== null && data.costAmountInr !== undefined;
        const hasNote = typeof data.costNote === 'string' && data.costNote.length > 0;
        if (!hasAmount && !hasNote) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['costNote'],
            message: 'Shared venue plans require an estimated INR amount or brief cost note.',
          });
        }
      } else if (data.costType === 'PAID_EXPERIENCE') {
        const hasAmount =
          typeof data.costAmountInr === 'number' && data.costAmountInr >= VALIDATION_LIMITS.COST_AMOUNT_INR_MIN;
        if (!hasAmount) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['costAmountInr'],
            message: 'Paid experiences require a ticket price in INR.',
          });
        }
      } else if (data.costAmountInr !== null && data.costAmountInr !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['costAmountInr'],
          message: 'Free activities cannot carry a shared INR cost.',
        });
      }
    });
}

export const CreateActivityBoundsSchema = createActivityBoundsSchema();
export const CommunityAdminCreateActivitySchema = createActivityBoundsSchema({ isSeedAdmin: true });
/** API shape: preserve field-level validation and defer safety/time decisions to domain errors. */
export const CreateActivityWriteSchema = createActivityBoundsSchema({
  isSeedAdmin: true,
  deferVenueAndScheduleValidation: true,
});
export type CreateActivityInput = z.infer<typeof CreateActivityBoundsSchema>;
export type CreateActivityWriteInput = z.infer<typeof CreateActivityWriteSchema>;

/** Partial activity edit. Authorization and merged location/schedule rules run in the service. */
export const UpdateActivitySchema = z
  .object({
    title: sanitizedTextSchema({ min: 5, max: 70, label: 'Activity title' }).optional(),
    categoryId: UuidSchema.optional(),
    description: sanitizedTextSchema({
      min: 20,
      max: 800,
      multiline: true,
      label: 'Description',
    }).optional(),
    guidelines: sanitizedTextSchema({ max: 300, multiline: true, label: 'Guidelines' })
      .nullable()
      .optional(),
    joinRule: z.enum(JOIN_RULES).optional(),
    startTime: z.string().datetime({ offset: true }).optional(),
    endTime: z.string().datetime({ offset: true }).optional(),
    neighborhoodId: UuidSchema.optional(),
    venueName: sanitizedTextSchema({ min: 3, max: 100, label: 'Venue name' }).optional(),
    venueAddress: sanitizedTextSchema({ min: 5, max: 200, label: 'Venue address' }).optional(),
    lat: PuneLatSchema.optional(),
    lng: PuneLngSchema.optional(),
    meetingPointInstructions: sanitizedTextSchema({
      max: 160,
      label: 'Meeting point instructions',
    })
      .nullable()
      .optional(),
    isPublicVenueConfirmed: z.literal(true).optional(),
    maxParticipants: z.number().int().min(2).max(50).optional(),
    skillLevel: z.enum(SKILL_LEVELS).optional(),
    costType: z.enum(COST_TYPES).optional(),
    costAmountInr: z.number().int().min(1).max(10_000).nullable().optional(),
    costNote: sanitizedTextSchema({ max: 80, label: 'Cost note' }).nullable().optional(),
    vibeTags: z.array(z.enum(ACTIVITY_VIBE_TAGS)).max(ACTIVITY_VIBE_TAGS.length).optional(),
    coverAssetId: UuidSchema.nullable().optional(),
    communityId: UuidSchema.nullable().optional(),
    visibility: z.enum(ACTIVITY_VISIBILITIES).optional(),
    waitlistEnabled: z.boolean().optional(),
    recurrence: RecurrenceRuleSchema,
    confirmNotifyParticipants: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).every((key) => key === 'confirmNotifyParticipants')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['root'],
        message: 'At least one activity field must be updated.',
      });
    }
    if ((data.lat === undefined) !== (data.lng === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [data.lat === undefined ? 'lat' : 'lng'],
        message: 'Latitude and longitude must be updated together.',
      });
    }
  });
export type UpdateActivityInput = z.infer<typeof UpdateActivitySchema>;

export const JoinActivitySchema = z.object({
  introNote: sanitizedTextSchema({
    max: VALIDATION_LIMITS.JOIN_INTRO_NOTE_MAX,
    multiline: true,
    label: 'Intro note',
  }).optional(),
});
export type JoinActivityInput = z.infer<typeof JoinActivitySchema>;

export const CancelActivitySchema = z.object({
  reason: z.enum(HOST_CANCELLATION_REASONS),
  note: sanitizedTextSchema({
    max: VALIDATION_LIMITS.CANCELLATION_NOTE_MAX,
    multiline: true,
    label: 'Cancellation note',
  }).optional(),
});
export type CancelActivityInput = z.infer<typeof CancelActivitySchema>;

export const RemoveParticipantSchema = z.object({
  reason: z.enum(PARTICIPANT_REMOVAL_REASONS),
});
export type RemoveParticipantInput = z.infer<typeof RemoveParticipantSchema>;

export const CompleteActivitySchema = z.object({
  attendance: z
    .array(
      z.object({
        userId: UuidSchema,
        status: z.enum(HOST_ATTENDANCE_MARKS),
      }),
    )
    .max(VALIDATION_LIMITS.ACTIVITY_CAPACITY_ADMIN_MAX)
    .optional(),
});
export type CompleteActivityInput = z.infer<typeof CompleteActivitySchema>;

export const SubmitActivityFeedbackSchema = z.object({
  didHappen: z.enum(FEEDBACK_DID_HAPPEN_OPTIONS),
  matchedDescription: z.enum(FEEDBACK_MATCH_OPTIONS).optional(),
  groupWelcoming: z.enum(FEEDBACK_WELCOMING_OPTIONS).optional(),
  privateComment: sanitizedTextSchema({
    max: VALIDATION_LIMITS.FEEDBACK_COMMENT_MAX,
    multiline: true,
    label: 'Private feedback comment',
  }).optional(),
  safetyFlagged: z.boolean().optional(),
});
export type SubmitActivityFeedbackInput = z.infer<typeof SubmitActivityFeedbackSchema>;

export const ExploreActivitiesQuerySchema = CursorPaginationQuerySchema.extend({
  q: sanitizedTextSchema({
    max: VALIDATION_LIMITS.SEARCH_QUERY_MAX,
    label: 'Search query',
  }).optional(),
  categorySlug: z.string().trim().min(1).max(40).optional(),
  dateWindow: z.enum(EXPLORE_DATE_WINDOWS).default('any'),
  fromDate: z.string().datetime({ offset: true }).optional(),
  toDate: z.string().datetime({ offset: true }).optional(),
  neighborhoodId: UuidSchema.optional(),
  radiusKm: DiscoveryRadiusSchema.optional(),
  costType: z.enum(EXPLORE_COST_FILTERS).default('all'),
  vibe: z.string().trim().max(120).optional(),
  matchInterests: z.coerce.boolean().optional(),
  joinRule: z.enum(EXPLORE_JOIN_RULE_FILTERS).default('all'),
  sort: z.enum(EXPLORE_SORTS).default('recommended'),
  lat: PuneLatSchema.optional(),
  lng: PuneLngSchema.optional(),
});
export type ExploreActivitiesQuery = z.infer<typeof ExploreActivitiesQuerySchema>;

export const MapDiscoveryQuerySchema = z
  .object({
    north: z.coerce.number().min(18).max(19),
    south: z.coerce.number().min(18).max(19),
    east: z.coerce.number().min(73).max(74.5),
    west: z.coerce.number().min(73).max(74.5),
    zoom: z.coerce.number().min(0).max(22).default(13),
    q: sanitizedTextSchema({
      max: VALIDATION_LIMITS.SEARCH_QUERY_MAX,
      label: 'Search query',
    }).optional(),
    categorySlug: z.string().trim().min(1).max(40).optional(),
    neighborhoodId: UuidSchema.optional(),
    dateWindow: z.enum(EXPLORE_DATE_WINDOWS).default('any'),
    fromDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    toDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    costType: z.enum(EXPLORE_COST_FILTERS).default('all'),
    vibe: z.preprocess(
      (value) => {
        if (typeof value === 'string') {
          return value
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean);
        }
        return value;
      },
      z.array(z.enum(ACTIVITY_VIBE_TAGS)).max(ACTIVITY_VIBE_TAGS.length).default([]),
    ),
    matchInterests: z.preprocess((value) => {
      if (value === 'true') return true;
      if (value === 'false') return false;
      return value;
    }, z.boolean().default(false)),
    joinRule: z.enum(EXPLORE_JOIN_RULE_FILTERS).default('all'),
  })
  .strict()
  .superRefine((bbox, ctx) => {
    if (bbox.north <= bbox.south || bbox.north - bbox.south > 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['north'],
        message: 'Map latitude bounds are invalid or exceed maximum 2-degree span.',
      });
    }
    if (bbox.east <= bbox.west || bbox.east - bbox.west > 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['east'],
        message: 'Map longitude bounds are invalid or exceed maximum 2-degree span.',
      });
    }
    if (bbox.dateWindow === 'custom') {
      if (!bbox.fromDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fromDate'],
          message: 'fromDate is required for a custom date range.',
        });
      }
      if (!bbox.toDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toDate'],
          message: 'toDate is required for a custom date range.',
        });
      }
      if (bbox.fromDate && bbox.toDate && bbox.fromDate > bbox.toDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fromDate'],
          message: 'fromDate must be on or before toDate.',
        });
      }
    }
  });
export type MapDiscoveryQuery = z.infer<typeof MapDiscoveryQuerySchema>;

/** Activity templates: reusable activity blueprints for quick creation. */
export const ActivityTemplateSchema = z.object({
  id: UuidSchema,
  userId: UuidSchema,
  title: sanitizedTextSchema({ min: 5, max: 70, label: 'Template title' }),
  description: sanitizedTextSchema({
    min: 20,
    max: 800,
    multiline: true,
    label: 'Description',
  }),
  categoryId: UuidSchema.nullable().optional(),
  neighborhoodId: UuidSchema.nullable().optional(),
  venueName: sanitizedTextSchema({ min: 3, max: 100, label: 'Venue name' }).nullable().optional(),
  venueAddress: sanitizedTextSchema({ min: 5, max: 200, label: 'Venue address' })
    .nullable()
    .optional(),
  lat: PuneLatSchema.nullable().optional(),
  lng: PuneLngSchema.nullable().optional(),
  meetingPointInstructions: sanitizedTextSchema({ max: 160, label: 'Meeting point instructions' })
    .nullable()
    .optional(),
  startTimeOffsetMinutes: z.number().int().min(0).max(525600).optional(), // offset from now in minutes
  durationMinutes: z.number().int().min(15).max(480).optional(),
  maxParticipants: z.number().int().min(2).max(50).optional(),
  skillLevel: z.enum(SKILL_LEVELS).optional(),
  costType: z.enum(COST_TYPES).optional(),
  costAmountInr: z.number().int().min(1).max(10_000).nullable().optional(),
  costNote: sanitizedTextSchema({ max: 80, label: 'Cost note' }).nullable().optional(),
  joinRule: z.enum(JOIN_RULES).optional(),
  isPublic: z.boolean().default(true),
  vibeTags: z.array(z.enum(ACTIVITY_VIBE_TAGS)).max(ACTIVITY_VIBE_TAGS.length).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ActivityTemplate = z.infer<typeof ActivityTemplateSchema>;

export const CreateActivityTemplateSchema = ActivityTemplateSchema.omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});
export type CreateActivityTemplateInput = z.infer<typeof CreateActivityTemplateSchema>;

export const UpdateActivityTemplateSchema = CreateActivityTemplateSchema.partial();
export type UpdateActivityTemplateInput = z.infer<typeof UpdateActivityTemplateSchema>;
