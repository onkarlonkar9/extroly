import { ACTIVITY_VIBE_TAGS } from '@extroly/contracts';
import { z } from 'zod';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date.');

const vibeSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string')
      return value
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);
    return value;
  },
  z.array(z.enum(ACTIVITY_VIBE_TAGS)).max(ACTIVITY_VIBE_TAGS.length).default([]),
);

const booleanQuerySchema = z.preprocess((value) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}, z.boolean().default(false));

const limitSchema = z.coerce
  .number()
  .int()
  .transform((value) => Math.max(1, Math.min(50, value)))
  .default(20);

export const ExploreQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(80).optional(),
    categorySlug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{1,40}$/)
      .optional(),
    dateWindow: z.enum(['any', 'today', 'tonight', 'tomorrow', 'weekend', 'custom']).default('any'),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
    neighborhoodId: z.string().uuid().optional(),
    radiusKm: z.enum(['2', '5', '10', '15', '20', 'city']).default('city'),
    costType: z.enum(['all', 'free', 'shared']).default('all'),
    vibe: vibeSchema,
    matchInterests: booleanQuerySchema,
    joinRule: z.enum(['all', 'open']).default('all'),
    sort: z
      .enum(['recommended', 'soonest', 'nearest', 'filling_fast', 'newest', 'popular'])
      .default('recommended'),
    lat: z.coerce.number().min(18).max(19).optional(),
    lng: z.coerce.number().min(73).max(74.5).optional(),
    cursor: z.string().trim().min(1).max(256).optional(),
    limit: limitSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if ((value.lat === undefined) !== (value.lng === undefined)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [value.lat === undefined ? 'lat' : 'lng'],
        message: 'Provide both lat and lng, or neither.',
      });
    }
    if (value.dateWindow === 'custom') {
      if (!value.fromDate) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fromDate'],
          message: 'fromDate is required for a custom date range.',
        });
      }
      if (!value.toDate) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toDate'],
          message: 'toDate is required for a custom date range.',
        });
      }
      if (value.fromDate && value.toDate && value.fromDate > value.toDate) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fromDate'],
          message: 'fromDate must be on or before toDate.',
        });
      }
    }
  });

export type ExploreQuery = z.infer<typeof ExploreQuerySchema>;
