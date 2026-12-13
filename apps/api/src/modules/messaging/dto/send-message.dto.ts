import { z } from 'zod';

export const SendMessageSchema = z
  .object({
    body: z.string().trim().min(1).max(1000),
    clientMessageId: z.string().uuid(),
    attachmentAssetId: z.string().uuid().optional(),
  })
  .strict();

export type SendMessageInput = z.infer<typeof SendMessageSchema>;
