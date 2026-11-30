import { z } from 'zod';

export const NeighborhoodQuerySchema = z.object({ city: z.literal('pune').optional() }).strict();

export type NeighborhoodQuery = z.infer<typeof NeighborhoodQuerySchema>;
