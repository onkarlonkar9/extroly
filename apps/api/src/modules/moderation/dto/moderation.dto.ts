import { ResolveModerationReportSchema } from '@extroly/contracts';
import { z } from 'zod';

export { ResolveModerationReportSchema };
export type { ResolveModerationReportInput } from '@extroly/contracts';

export const ModerationReportsQuerySchema = z.object({
  status: z.enum(['SUBMITTED', 'UNDER_REVIEW', 'ACTION_TAKEN', 'CLOSED_NO_VIOLATION']).optional(),
  tier: z.enum(['P0', 'P1', 'P2']).optional(),
  cursor: z.string().trim().min(1).max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ModerationReportsQuery = z.infer<typeof ModerationReportsQuerySchema>;
