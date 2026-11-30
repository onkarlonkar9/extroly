import { z } from 'zod';

export const PatchNotificationPreferencesSchema = z
  .object({
    pushReminders: z.boolean().optional(),
    pushJoinUpdates: z.boolean().optional(),
    pushChatMessages: z.boolean().optional(),
    pushConnections: z.boolean().optional(),
    pushCommunities: z.boolean().optional(),
    emailCancellationsAlerts: z.boolean().optional(),
    quietHoursEnabled: z.boolean().optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, 'At least one preference must be provided.');

export type PatchNotificationPreferencesInput = z.infer<typeof PatchNotificationPreferencesSchema>;
