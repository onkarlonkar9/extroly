import { z } from 'zod';

export const ActivitiesMeQuerySchema = z
  .object({
    tab: z.enum(['upcoming', 'created', 'past']).default('upcoming'),
    cursor: z.string().trim().min(1).max(256).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type ActivitiesMeQuery = z.infer<typeof ActivitiesMeQuerySchema>;
