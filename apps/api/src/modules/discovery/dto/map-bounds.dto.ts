import {
  ERROR_CODES,
  MapDiscoveryQuerySchema,
  type MapDiscoveryQuery,
  PuneLatSchema,
  PuneLngSchema,
} from '@extroly/contracts';
import { z } from 'zod';
import { DomainException } from '../../../common/exceptions/domain.exception';

const BBOX_FIELDS = new Set(['north', 'south', 'east', 'west']);

function validationDetails(issues: readonly z.ZodIssue[]) {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join('.') : 'root',
    message: issue.message,
  }));
}

/** Parse the shared map query while returning a dedicated error code for bad viewport bounds. */
export function parseMapBoundsDto(value: unknown): MapDiscoveryQuery {
  const parsed = MapDiscoveryQuerySchema.safeParse(value);
  if (parsed.success) return parsed.data;

  const bboxIssues = parsed.error.issues.filter((issue) =>
    BBOX_FIELDS.has(String(issue.path[0] ?? '')),
  );
  if (bboxIssues.length > 0) {
    throw new DomainException(
      ERROR_CODES.BBOX_INVALID,
      'The map viewport bounds are invalid or outside the Pune launch area.',
      validationDetails(bboxIssues),
    );
  }
  throw new DomainException(
    ERROR_CODES.VALIDATION_ERROR,
    'Validation failed for one or more map filters.',
    validationDetails(parsed.error.issues),
  );
}

export const MapPreviewQuerySchema = z
  .object({
    lat: PuneLatSchema.optional(),
    lng: PuneLngSchema.optional(),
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

export type MapPreviewQuery = z.infer<typeof MapPreviewQuerySchema>;
