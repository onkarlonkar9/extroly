import { z } from 'zod';

export const JoinActivitySchema = z
  .object({
    introNote: z.string().trim().max(140).optional(),
  })
  .strict();

export type JoinActivityInput = z.infer<typeof JoinActivitySchema>;
