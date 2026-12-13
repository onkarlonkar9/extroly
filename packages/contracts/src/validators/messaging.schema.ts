import { z } from 'zod';
import { MUTE_DURATIONS } from '../enums.js';
import { VALIDATION_LIMITS } from '../envelopes.js';
import { UuidSchema, sanitizedTextSchema } from './zod-helpers.js';

export const SendMessageSchema = z.object({
  clientMessageId: UuidSchema,
  body: sanitizedTextSchema({
    min: VALIDATION_LIMITS.MESSAGE_BODY_MIN,
    max: VALIDATION_LIMITS.MESSAGE_BODY_MAX,
    multiline: true,
    label: 'Message body',
  }),
  attachmentAssetId: UuidSchema.optional(),
});
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export const SocketSendMessageSchema = SendMessageSchema.extend({
  conversationId: UuidSchema,
});
export type SocketSendMessageInput = z.infer<typeof SocketSendMessageSchema>;

export const MarkConversationReadSchema = z.object({
  lastReadMessageId: UuidSchema,
});
export type MarkConversationReadInput = z.infer<typeof MarkConversationReadSchema>;

export const MuteConversationSchema = z.object({
  duration: z.enum(MUTE_DURATIONS),
});
export type MuteConversationInput = z.infer<typeof MuteConversationSchema>;

export const CreateDirectConversationSchema = z.object({
  targetUserId: UuidSchema,
});
export type CreateDirectConversationInput = z.infer<typeof CreateDirectConversationSchema>;

export const CreateConnectionRequestSchema = z
  .object({
    recipientUserId: UuidSchema,
    sourceActivityId: UuidSchema.optional(),
    sourceCommunityId: UuidSchema.optional(),
    introNote: sanitizedTextSchema({
      max: VALIDATION_LIMITS.CONNECTION_INTRO_NOTE_MAX,
      multiline: true,
      label: 'Connection note',
    }).optional(),
  })
  .refine((data) => data.sourceActivityId !== undefined || data.sourceCommunityId !== undefined, {
    path: ['sourceActivityId'],
    message: 'NO_SHARED_CONTEXT: Connection requests require a shared activity or community.',
  });
export type CreateConnectionRequestInput = z.infer<typeof CreateConnectionRequestSchema>;
