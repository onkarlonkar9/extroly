import { z } from 'zod';

export const ResolveNeighborhoodSchema = z
  .object({
    lat: z.number().finite().min(-90).max(90),
    lng: z.number().finite().min(-180).max(180),
  })
  .strict();

export type ResolveNeighborhoodInput = z.infer<typeof ResolveNeighborhoodSchema>;
