import { z } from 'zod';

const uuid = z.string().uuid();

export const ConversationRoomSchema = z.object({ conversationId: uuid }).strict();
export type ConversationRoomInput = z.infer<typeof ConversationRoomSchema>;

export const SocketSendMessageSchema = z
  .object({
    conversationId: uuid,
    clientMessageId: uuid,
    body: z.string().trim().min(1).max(1000),
    attachmentAssetId: uuid.optional(),
  })
  .strict();
export type SocketSendMessageInput = z.infer<typeof SocketSendMessageSchema>;

export const ConversationReadEventSchema = z
  .object({ conversationId: uuid, lastReadMessageId: uuid })
  .strict();
export type ConversationReadEventInput = z.infer<typeof ConversationReadEventSchema>;
