import { PUSH_PLATFORMS } from '@extroly/contracts';
import { z } from 'zod';

export const RegisterDeviceTokenSchema = z.object({
  token: z.string().trim().min(1).max(255),
  platform: z.enum(PUSH_PLATFORMS),
});

export type RegisterDeviceTokenInput = z.infer<typeof RegisterDeviceTokenSchema>;
