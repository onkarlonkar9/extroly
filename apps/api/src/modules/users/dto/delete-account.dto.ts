import { z } from 'zod';
import { sanitizedTextSchema } from '@extroly/contracts';

export const DeleteAccountSchema = z
  .object({
    password: z.string().min(1).max(128),
    reason: sanitizedTextSchema({ max: 240, multiline: true, label: 'Deletion reason' }).optional(),
  })
  .strict();

export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;
