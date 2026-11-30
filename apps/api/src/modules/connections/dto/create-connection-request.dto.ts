import { z } from 'zod';

export const CreateConnectionRequestSchema = z
  .object({
    recipientUserId: z.string().uuid(),
    sourceActivityId: z.string().uuid().optional(),
    sourceCommunityId: z.string().uuid().optional(),
    introNote: z.string().trim().max(140).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.sourceActivityId) !== Boolean(value.sourceCommunityId), {
    path: ['sourceActivityId'],
    message: 'Choose exactly one shared activity or community as the connection context.',
  });

export type CreateConnectionRequestInput = z.infer<typeof CreateConnectionRequestSchema>;
