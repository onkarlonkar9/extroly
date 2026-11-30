import { z } from 'zod';

export const NotificationsQuerySchema = z.object({
  category: z.enum(['all', 'activities', 'requests', 'communities']).default('all'),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type NotificationsQuery = z.infer<typeof NotificationsQuerySchema>;

export const ReadAllNotificationsQuerySchema = z.object({
  category: z.enum(['all', 'activities', 'requests', 'communities']).optional(),
});

export type ReadAllNotificationsQuery = z.infer<typeof ReadAllNotificationsQuerySchema>;
