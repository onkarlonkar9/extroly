import { z } from 'zod';

export const LeaveActivitySchema = z
  .object({
    reason: z.string().trim().max(120).optional(),
  })
  .strict();

export type LeaveActivityInput = z.infer<typeof LeaveActivitySchema>;
