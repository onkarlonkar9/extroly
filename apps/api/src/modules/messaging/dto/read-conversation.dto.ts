import { z } from 'zod';

export const ReadConversationSchema = z.object({ lastReadMessageId: z.string().uuid() }).strict();
export type ReadConversationInput = z.infer<typeof ReadConversationSchema>;
