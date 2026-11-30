import { HOST_ATTENDANCE_MARKS } from '@extroly/contracts';
import { z } from 'zod';

export const CompleteActivitySchema = z
  .object({
    attendance: z
      .array(
        z
          .object({
            userId: z.string().uuid(),
            status: z.enum(HOST_ATTENDANCE_MARKS),
          })
          .strict(),
      )
      .max(50)
      .optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const userIds = value.attendance?.map((item) => item.userId) ?? [];
    if (new Set(userIds).size !== userIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['attendance'],
        message: 'Each participant can only be marked once.',
      });
    }
  });

export type CompleteActivityInput = z.infer<typeof CompleteActivitySchema>;
