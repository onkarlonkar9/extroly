import {
  FEEDBACK_DID_HAPPEN_OPTIONS,
  FEEDBACK_MATCH_OPTIONS,
  FEEDBACK_WELCOMING_OPTIONS,
} from '@extroly/contracts';
import { z } from 'zod';

export const ActivityFeedbackSchema = z
  .object({
    didHappen: z.enum(FEEDBACK_DID_HAPPEN_OPTIONS),
    matchedDescription: z.enum(FEEDBACK_MATCH_OPTIONS).optional(),
    groupWelcoming: z.enum(FEEDBACK_WELCOMING_OPTIONS).optional(),
    privateComment: z.string().trim().max(250).optional(),
    safetyFlagged: z.boolean().default(false),
  })
  .strict();

export type ActivityFeedbackInput = z.infer<typeof ActivityFeedbackSchema>;
