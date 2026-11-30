import { z } from 'zod';

export const SavedActivitiesQuerySchema = z
  .object({
    cursor: z.string().trim().min(1).max(256).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type SavedActivitiesQuery = z.infer<typeof SavedActivitiesQuerySchema>;
