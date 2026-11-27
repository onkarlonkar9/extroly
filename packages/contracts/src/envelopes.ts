import { z, ZodError } from 'zod';
import { ERROR_CODES, type ErrorCode } from './errors.js';

export const EXTROLY_API_PREFIX = '/api/v1' as const;
export const EXTROLY_WS_NAMESPACE = '/realtime' as const;
export const EXTROLY_LAUNCH_CITY = 'pune' as const;

/**
 * Shared product validation & geographic bounds aligned with UI_UX_BRIEF §12 and BACKEND_SCHEMA_API §14.
 */
export const VALIDATION_LIMITS = {
  EMAIL_MIN: 5,
  EMAIL_MAX: 255,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
  OTP_LENGTH: 6,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 40,
  BIO_MAX: 180,
  INTERESTS_MIN: 3,
  INTERESTS_MAX: 10,
  ACTIVITY_TITLE_MIN: 5,
  ACTIVITY_TITLE_MAX: 70,
  ACTIVITY_DESCRIPTION_MIN: 20,
  ACTIVITY_DESCRIPTION_MAX: 800,
  ACTIVITY_GUIDELINES_MAX: 300,
  VENUE_NAME_MIN: 3,
  VENUE_NAME_MAX: 100,
  VENUE_ADDRESS_MIN: 5,
  VENUE_ADDRESS_MAX: 200,
  MEETING_POINT_INSTRUCTIONS_MAX: 160,
  COST_AMOUNT_INR_MIN: 1,
  COST_AMOUNT_INR_MAX: 10000,
  COST_NOTE_MAX: 80,
  JOIN_INTRO_NOTE_MAX: 140,
  CONNECTION_INTRO_NOTE_MAX: 140,
  LEAVE_REASON_MAX: 120,
  CANCELLATION_NOTE_MAX: 240,
  ACCOUNT_DELETION_REASON_MAX: 240,
  FEEDBACK_COMMENT_MAX: 250,
  MESSAGE_BODY_MIN: 1,
  MESSAGE_BODY_MAX: 1000,
  REPORT_DETAILS_MAX: 500,
  SEARCH_QUERY_MAX: 80,
  CONNECTION_SEARCH_MAX: 60,
  ACTIVITY_CAPACITY_MIN: 2,
  ACTIVITY_CAPACITY_PEER_MAX: 30,
  ACTIVITY_CAPACITY_ADMIN_MAX: 50,
  ACTIVITY_START_MIN_LEAD_MINUTES: 30,
  ACTIVITY_START_MAX_DAYS: 60,
  ACTIVITY_MAX_DURATION_HOURS: 12,
  MAX_MEDIA_BYTES: 5 * 1024 * 1024,
  CURSOR_LIMIT_DEFAULT: 20,
  CURSOR_LIMIT_MAX: 50,
  PUSH_TOKEN_MAX: 255,
  MODERATION_REASON_MAX: 300,
  REPORTER_RESOLUTION_NOTE_MAX: 240,
} as const;

export const PUNE_BBOX = {
  minLat: 18.0,
  maxLat: 19.0,
  minLng: 73.0,
  maxLng: 74.5,
} as const;

export interface CursorMeta {
  cursor?: string | null;
  hasMore?: boolean;
  requestId: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: CursorMeta;
}

export interface ValidationDetail {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  code: ErrorCode;
  message: string;
  details: ValidationDetail[];
  requestId: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export const CursorPaginationQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(256).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(VALIDATION_LIMITS.CURSOR_LIMIT_MAX)
    .default(VALIDATION_LIMITS.CURSOR_LIMIT_DEFAULT),
});

export type CursorPaginationQuery = z.infer<typeof CursorPaginationQuerySchema>;

/** Construct a canonical REST success envelope. */
export function buildApiSuccess<T>(data: T, meta: CursorMeta): ApiSuccessResponse<T> {
  return {
    success: true,
    data,
    meta,
  };
}

/** Construct a canonical REST error envelope. */
export function buildApiError(params: {
  code: ErrorCode;
  message: string;
  details?: ValidationDetail[];
  requestId: string;
  timestamp?: string;
}): ApiErrorResponse {
  return {
    success: false,
    error: {
      code: params.code,
      message: params.message,
      details: params.details ?? [],
      requestId: params.requestId,
      timestamp: params.timestamp ?? new Date().toISOString(),
    },
  };
}

/** Deterministically map Zod validation issues to API ValidationDetail items. */
export function mapZodErrorToValidationDetails(error: ZodError): ValidationDetail[] {
  const seen = new Set<string>();
  const details: ValidationDetail[] = [];

  for (const issue of error.issues) {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'root';
    const key = `${field}::${issue.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      details.push({ field, message: issue.message });
    }
  }

  return details;
}

/** Format a ZodError directly into an ApiErrorResponse envelope. */
export function formatZodErrorResponse(
  error: ZodError,
  requestId: string,
  timestamp?: string,
): ApiErrorResponse {
  return buildApiError({
    code: ERROR_CODES.VALIDATION_ERROR,
    message: 'Validation failed for one or more fields.',
    details: mapZodErrorToValidationDetails(error),
    requestId,
    timestamp,
  });
}
