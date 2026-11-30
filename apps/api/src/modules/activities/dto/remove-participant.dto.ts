import { PARTICIPANT_REMOVAL_REASONS } from '@extroly/contracts';
import { z } from 'zod';

export const RemoveParticipantSchema = z
  .object({
    reason: z.enum(PARTICIPANT_REMOVAL_REASONS),
  })
  .strict();

export type RemoveParticipantInput = z.infer<typeof RemoveParticipantSchema>;
