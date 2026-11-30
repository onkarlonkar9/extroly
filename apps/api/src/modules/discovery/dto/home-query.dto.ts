import { z } from 'zod';

export const HomeQuerySchema = z
  .object({
    neighborhoodId: z.string().uuid().optional(),
    lat: z.coerce.number().min(18).max(19).optional(),
    lng: z.coerce.number().min(73).max(74.5).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if ((value.lat === undefined) !== (value.lng === undefined)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [value.lat === undefined ? 'lat' : 'lng'],
        message: 'Provide both lat and lng, or neither.',
      });
    }
  });

export type HomeQuery = z.infer<typeof HomeQuerySchema>;
