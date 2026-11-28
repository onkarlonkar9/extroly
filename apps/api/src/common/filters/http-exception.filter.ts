import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  buildApiError,
  ERROR_CODES,
  type ErrorCode,
  type ValidationDetail,
} from '@extroly/contracts';
import type { Response } from 'express';
import { DomainException } from '../exceptions/domain.exception';
import { type RequestWithId, resolveRequestId } from '../request-id/request-id';

const INTERNAL_ERROR_MESSAGE = 'An unexpected error occurred. Please try again.';

interface ErrorShape {
  status: number;
  code: ErrorCode;
  message: string;
  details: ValidationDetail[];
}

function codeForStatus(status: number): ErrorCode {
  switch (status) {
    case HttpStatus.UNAUTHORIZED:
      return ERROR_CODES.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ERROR_CODES.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ERROR_CODES.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return ERROR_CODES.CONFLICT;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ERROR_CODES.RATE_LIMITED;
    case HttpStatus.SERVICE_UNAVAILABLE:
      return ERROR_CODES.SERVICE_UNAVAILABLE;
    default:
      return status >= 500 ? ERROR_CODES.INTERNAL_ERROR : ERROR_CODES.BAD_REQUEST;
  }
}

/** Pull a human-readable message out of a Nest HttpException response body. */
function messageFromHttpException(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === 'string') {
    return response;
  }
  const message = (response as { message?: unknown }).message;
  if (typeof message === 'string') {
    return message;
  }
  if (Array.isArray(message) && typeof message[0] === 'string') {
    return message[0];
  }
  return exception.message;
}

/** Stable messages for body-parser errors, whose raw messages echo fragments of the payload. */
const BODY_PARSER_MESSAGES: Record<string, string> = {
  'entity.parse.failed': 'Request body contains invalid JSON.',
  'entity.too.large': 'Request body is too large.',
};

/**
 * Return the friendly message for a body-parser (http-errors) failure, if this is one.
 * The Nest 12 Express adapter wraps these in an HttpException with the original as `cause`.
 */
function bodyParserMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  const { type } = error as { type?: unknown };
  return typeof type === 'string' ? BODY_PARSER_MESSAGES[type] : undefined;
}

function toErrorShape(exception: unknown): ErrorShape {
  if (exception instanceof DomainException) {
    return {
      status: exception.getStatus(),
      code: exception.code,
      message: exception.message,
      details: exception.details,
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    // 5xx HttpExceptions may carry internal detail in their message.
    const message =
      status >= 500
        ? INTERNAL_ERROR_MESSAGE
        : (bodyParserMessage(exception.cause) ?? messageFromHttpException(exception));
    return { status, code: codeForStatus(status), message, details: [] };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: ERROR_CODES.INTERNAL_ERROR,
    message: INTERNAL_ERROR_MESSAGE,
    details: [],
  };
}

/**
 * Formats every HTTP error as `{ success: false, error: { code, message, details, requestId,
 * timestamp } }`. Unexpected errors are logged with their stack server-side, and the client
 * only ever receives a generic message (no stack traces, SQL, or internal messages).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      throw exception;
    }

    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const requestId = resolveRequestId(http.getRequest<RequestWithId>(), response);
    const shape = toErrorShape(exception);

    if (shape.status >= 500) {
      this.logger.error({ err: exception, requestId }, 'Unhandled error while processing request');
    }

    if (response.headersSent) {
      return;
    }

    if (exception instanceof DomainException && exception.retryAfterSec !== undefined) {
      response.setHeader('Retry-After', String(Math.max(1, Math.ceil(exception.retryAfterSec))));
    }
    response.status(shape.status).json(
      buildApiError({
        code: shape.code,
        message: shape.message,
        details: shape.details,
        requestId,
      }),
    );
  }
}
