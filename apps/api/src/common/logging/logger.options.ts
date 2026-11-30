import type { IncomingMessage } from 'node:http';
import { stdTimeFunctions, type LoggerOptions } from 'pino';
import type { Options as PinoHttpOptions } from 'pino-http';
import type { AppConfig } from '../../config/env.config';
import { resolveRequestId } from '../request-id/request-id';

export const LOG_REDACT_CENSOR = '[REDACTED]';

/** Field names that must never appear in plaintext in any log line (TRD §18, BACKEND §16). */
export const SENSITIVE_LOG_KEYS = [
  'password',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'otp',
  'email',
  'dob',
  'lat',
  'lng',
] as const;

/** How many object levels below the root a sensitive key is redacted at. */
const REDACT_DEPTH = 4;

/** Keep useful server-side stack frames without persisting an error message that may echo input. */
function serializeErrorWithoutMessage(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return { type: typeof error };
  }

  return {
    type: error.name,
    stack: error.stack?.split('\n').slice(1).join('\n'),
  };
}

const SAFE_LOG_SERIALIZERS = { err: serializeErrorWithoutMessage };

function pathsForKey(key: string): string[] {
  return Array.from({ length: REDACT_DEPTH + 1 }, (_, depth) =>
    [...Array<string>(depth).fill('*'), key].join('.'),
  );
}

export const LOG_REDACT_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  ...SENSITIVE_LOG_KEYS.flatMap(pathsForKey),
];

/** Base pino options shared by the HTTP logger and any standalone logger. */
export function buildBaseLoggerOptions(config: AppConfig): LoggerOptions {
  return {
    level: config.LOG_LEVEL ?? (config.NODE_ENV === 'test' ? 'silent' : 'info'),
    base: { service: 'extroly-api', env: config.NODE_ENV },
    timestamp: stdTimeFunctions.isoTime,
    redact: { paths: [...LOG_REDACT_PATHS], censor: LOG_REDACT_CENSOR },
    serializers: SAFE_LOG_SERIALIZERS,
  };
}

/** Drop the query string: it can carry coordinates (`?lat=&lng=`) and search text. */
function pathWithoutQuery(url: string | undefined): string | undefined {
  return url?.split('?')[0];
}

interface SerializedRequest {
  id: unknown;
  method: string;
  url: string;
  headers: IncomingMessage['headers'];
}

export function buildPinoHttpOptions(config: AppConfig): PinoHttpOptions {
  return {
    ...buildBaseLoggerOptions(config),
    genReqId: (req, res) => resolveRequestId(req, res),
    // Top-level on every line logged during the request, so logs can be filtered by it.
    customProps: (req) => ({ requestId: resolveRequestId(req) }),
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) {
        return 'error';
      }
      return res.statusCode >= 400 ? 'warn' : 'info';
    },
    serializers: {
      ...SAFE_LOG_SERIALIZERS,
      req: (req: SerializedRequest) => ({
        id: req.id,
        method: req.method,
        url: pathWithoutQuery(req.url),
        headers: req.headers,
      }),
    },
  };
}
