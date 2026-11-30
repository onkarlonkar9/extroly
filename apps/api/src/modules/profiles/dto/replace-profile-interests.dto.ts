import { z } from 'zod';
import { UuidSchema } from '@extroly/contracts';

/** Cardinality has a domain error code, so the service validates the 3–10 item rule. */
export const ReplaceProfileInterestsSchema = z
  .object({ interestIds: z.array(UuidSchema) })
  .strict();

export type ReplaceProfileInterestsInput = z.infer<typeof ReplaceProfileInterestsSchema>;
