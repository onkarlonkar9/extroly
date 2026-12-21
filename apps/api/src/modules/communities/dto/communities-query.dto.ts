import { COMMUNITY_DISCOVERY_SCOPES } from '@extroly/contracts';
import { z } from 'zod';

export const CommunitiesQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    categorySlug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/)
      .max(40)
      .optional(),
    neighborhoodId: z.string().uuid().optional(),
    mine: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    scope: z.enum(COMMUNITY_DISCOVERY_SCOPES).optional(),
    cursor: z.string().trim().min(1).max(512).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type CommunitiesQuery = z.infer<typeof CommunitiesQuerySchema>;

export const CommunityPageQuerySchema = z
  .object({
    cursor: z.string().trim().min(1).max(512).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type CommunityPageQuery = z.infer<typeof CommunityPageQuerySchema>;
