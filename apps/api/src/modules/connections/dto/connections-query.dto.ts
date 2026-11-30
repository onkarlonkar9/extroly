import { z } from 'zod';

export const ConnectionsQuerySchema = z
  .object({
    q: z.string().trim().max(60).optional(),
    cursor: z.string().trim().min(1).max(256).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type ConnectionsQuery = z.infer<typeof ConnectionsQuerySchema>;
