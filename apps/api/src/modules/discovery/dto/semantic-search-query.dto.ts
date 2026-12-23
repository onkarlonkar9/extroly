import { z } from 'zod';

const limitSchema = z.coerce
  .number()
  .int()
  .transform((value) => Math.max(1, Math.min(50, value)))
  .default(20);

export const SemanticSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120),
    cityCode: z.string().trim().min(1).max(20).default('pune'),
    limit: limitSchema,
  })
  .strict();

export type SemanticSearchQuery = z.infer<typeof SemanticSearchQuerySchema>;
