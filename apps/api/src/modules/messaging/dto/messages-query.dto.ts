import { z } from 'zod';

export const MessagesQuerySchema = z
  .object({
    cursor: z.string().trim().min(1).max(256).optional(),
    afterMessageId: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(50),
  })
  .strict()
  .refine((query) => !(query.cursor && query.afterMessageId), {
    path: ['cursor'],
    message: 'Use a message cursor or afterMessageId, not both.',
  });

export type MessagesQuery = z.infer<typeof MessagesQuerySchema>;
