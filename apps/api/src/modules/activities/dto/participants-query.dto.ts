import { z } from 'zod';

export const ParticipantsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export type ParticipantsQuery = z.infer<typeof ParticipantsQuerySchema>;
