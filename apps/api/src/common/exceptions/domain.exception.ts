import { HttpException } from '@nestjs/common';
import { ERROR_HTTP_STATUS, type ErrorCode, type ValidationDetail } from '@extroly/contracts';

export interface DomainExceptionOptions {
  cause?: unknown;
  /** Sent as the `Retry-After` header (seconds), e.g. for cooldowns and lockouts. */
  retryAfterSec?: number;
}

/**
 * Base class for expected business errors. The HTTP status comes from the shared
 * `ERROR_HTTP_STATUS` map so mobile and API always agree on code -> status.
 *
 * @example throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'This activity is full.');
 */
export class DomainException extends HttpException {
  readonly code: ErrorCode;
  readonly details: ValidationDetail[];
  readonly retryAfterSec?: number;

  constructor(
    code: ErrorCode,
    message: string,
    details: ValidationDetail[] = [],
    options: DomainExceptionOptions = {},
  ) {
    super({ code, message, details }, ERROR_HTTP_STATUS[code], { cause: options.cause });
    this.name = 'DomainException';
    this.code = code;
    this.details = details;
    this.retryAfterSec = options.retryAfterSec;
  }
}
