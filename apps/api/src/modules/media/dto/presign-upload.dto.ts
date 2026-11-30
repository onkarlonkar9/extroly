import { MEDIA_MIME_TYPES, UPLOADABLE_MEDIA_PURPOSES } from '@extroly/contracts';
import { z } from 'zod';

export const MAX_MEDIA_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MEDIA_UPLOAD_TTL_SECONDS = 120;

export const PresignUploadSchema = z
  .object({
    purpose: z.enum(UPLOADABLE_MEDIA_PURPOSES),
    mimeType: z.enum(MEDIA_MIME_TYPES),
    byteSize: z.number().int().min(1).max(MAX_MEDIA_UPLOAD_BYTES),
  })
  .strict();

export type PresignUploadInput = z.infer<typeof PresignUploadSchema>;
