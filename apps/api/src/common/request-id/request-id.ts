import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const REQUEST_ID_HEADER = 'X-Request-Id';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RequestWithId = IncomingMessage & { requestId?: string };

/**
 * Return the correlation ID for this request, creating it on first call.
 *
 * Reuses a client-supplied `X-Request-Id` only when it is a UUID (anything else could inject
 * arbitrary text into logs), otherwise generates one. Idempotent, so the logger, the
 * middleware, the interceptor, and the exception filter can all call it in any order.
 */
export function resolveRequestId(req: RequestWithId, res?: ServerResponse): string {
  let requestId = req.requestId;

  if (!requestId) {
    const header = req.headers[REQUEST_ID_HEADER.toLowerCase()];
    const candidate = (Array.isArray(header) ? header[0] : header)?.trim();
    requestId = candidate && UUID_REGEX.test(candidate) ? candidate.toLowerCase() : randomUUID();
    req.requestId = requestId;
  }

  if (res && !res.headersSent && !res.hasHeader(REQUEST_ID_HEADER)) {
    res.setHeader(REQUEST_ID_HEADER, requestId);
  }

  return requestId;
}
