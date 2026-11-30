import { z } from 'zod';

export const ConnectionRequestsQuerySchema = z
  .object({
    direction: z.enum(['received', 'sent']),
    cursor: z.string().trim().min(1).max(256).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type ConnectionRequestsQuery = z.infer<typeof ConnectionRequestsQuerySchema>;
