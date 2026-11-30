import { z } from 'zod';

export const MuteConversationSchema = z
  .object({ duration: z.enum(['8H', '1W', 'FOREVER', 'UNMUTE']) })
  .strict();

export type MuteConversationInput = z.infer<typeof MuteConversationSchema>;
