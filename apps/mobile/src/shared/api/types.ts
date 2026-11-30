import type { ErrorCode, ValidationDetail } from '@extroly/contracts';

/** Client-side failure codes that never come from the API envelope. */
export const CLIENT_ERROR_CODES = {
  /** Request never reached the server (offline, DNS, TLS, connection reset). */
  NETWORK_ERROR: 'NETWORK_ERROR',
  /** Request exceeded the client timeout. */
  TIMEOUT: 'TIMEOUT',
  /** Server answered with a body that is not a canonical envelope. */
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  /** Refresh token was rejected; the local session has been cleared. */
  SESSION_EXPIRED: 'SESSION_EXPIRED',
} as const;

export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[keyof typeof CLIENT_ERROR_CODES];
export type ApiClientErrorCode = ErrorCode | ClientErrorCode;

export interface ApiClientErrorInit {
  /** HTTP status, or `0` when no response was received. */
  status: number;
  code: ApiClientErrorCode;
  message: string;
  details?: ValidationDetail[];
  requestId?: string | null;
  retryAfterSec?: number | null;
}

/** Typed error thrown by the mobile API client for every non-2xx or transport failure. */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiClientErrorCode;
  readonly details: ValidationDetail[];
  readonly requestId: string | null;
  readonly retryAfterSec: number | null;

  constructor(init: ApiClientErrorInit) {
    super(init.message);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ApiClientError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details ?? [];
    this.requestId = init.requestId ?? null;
    this.retryAfterSec = init.retryAfterSec ?? null;
  }

  /** True when the failure is transient connectivity rather than a server decision. */
  get isNetworkError(): boolean {
    return (
      this.code === CLIENT_ERROR_CODES.NETWORK_ERROR || this.code === CLIENT_ERROR_CODES.TIMEOUT
    );
  }
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return error instanceof ApiClientError;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueryParamValue = string | number | boolean | null | undefined;

export interface ApiPage<T> {
  items: T[];
  cursor: string | null;
  hasMore: boolean;
}

export interface ApiRequestOptions {
  method?: HttpMethod;
  /** JSON-serialisable request body. */
  body?: unknown;
  query?: Record<string, QueryParamValue | readonly QueryParamValue[]>;
  headers?: Record<string, string>;
  /** Attach the in-memory access token and refresh on token 401s. Defaults to `true`. */
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}
