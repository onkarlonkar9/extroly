import { UuidSchema } from '@extroly/contracts';
import { z } from 'zod';

export const ConfirmUploadSchema = z
  .object({
    assetId: UuidSchema,
    // Accepted for client convenience but never trusted; dimensions are read from decoded bytes.
    width: z.number().int().positive().max(32_767).optional(),
    height: z.number().int().positive().max(32_767).optional(),
  })
  .strict();

export type ConfirmUploadInput = z.infer<typeof ConfirmUploadSchema>;
