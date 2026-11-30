import { z } from 'zod';

export const CreateSeedCommunitySchema = z
  .object({
    name: z.string().trim().min(3).max(80),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/)
      .min(1)
      .max(80),
    categoryId: z.string().uuid(),
    neighborhoodId: z.string().uuid().optional(),
    coverAssetId: z.string().uuid().optional(),
    description: z.string().trim().min(1).max(600),
    rulesText: z.string().trim().min(20).max(1000),
    adminUserId: z.string().uuid(),
  })
  .strict();

export type CreateSeedCommunityInput = z.infer<typeof CreateSeedCommunitySchema>;
