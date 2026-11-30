import { CreateReportSchema, BlockUserSchema } from '@extroly/contracts';
import { z } from 'zod';

export { CreateReportSchema, BlockUserSchema };
export type { CreateReportInput, BlockUserInput } from '@extroly/contracts';

export const SafetyReportsQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type SafetyReportsQuery = z.infer<typeof SafetyReportsQuerySchema>;
export const SafetyBlocksQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type SafetyBlocksQuery = z.infer<typeof SafetyBlocksQuerySchema>;
