import { z } from 'zod';

export const CreateDirectSchema = z.object({ targetUserId: z.string().uuid() }).strict();
export type CreateDirectInput = z.infer<typeof CreateDirectSchema>;
