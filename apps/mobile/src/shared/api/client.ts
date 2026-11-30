import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  ErrorCode,
  TokenPairResponse,
} from '@extroly/contracts';
import { mobileEnv } from '../config/env';
import {
  ApiClientError,
  CLIENT_ERROR_CODES,
  isApiClientError,
  type ApiPage,
  type ApiClientErrorCode,
  type ApiRequestOptions,
  type QueryParamValue,
} from './types';

/** Path of the rotation endpoint, relative to the `/api/v1` base URL. */
export const REFRESH_PATH = '/auth/refresh';
export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

/** 401 codes meaning "access token missing/expired/invalid": refresh once, then replay. */
const REFRESHABLE_401_CODES: ReadonlySet<ApiClientErrorCode> = new Set<ApiClientErrorCode>([
  'TOKEN_INVALID',
  'UNAUTHORIZED',
]);

export type SessionExpiryReason = 'refresh_rejected' | 'missing_refresh_token';

/**
 * Connects the transport to session state without the client importing feature stores.
 * The auth feature registers the real implementation (see `features/auth/session.ts`).
 */
export interface SessionBridge {
  /** Current access token held in memory only. */
  getAccessToken(): string | null;
  /** Refresh token from expo-secure-store. */
  getRefreshToken(): Promise<string | null>;
  /** Persist the rotated refresh token to SecureStore, then publish the new access token. */
  onTokensRefreshed(tokens: TokenPairResponse): Promise<void>;
  /** Refresh is impossible or was rejected: wipe the local session. */
  onSessionExpired(reason: SessionExpiryReason): Promise<void>;
  /** A suspension is an account lockout, not a transient token-expiry message. */
  onAccountSuspended?(): Promise<void>;
}

export interface ApiClientConfig {
  baseUrl: string;
  session: SessionBridge;
  fetchFn?: (input: string, init: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  createRequestId?: () => string;
}

type BodylessOptions = Omit<ApiRequestOptions, 'method' | 'body'>;

export interface ApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
  get<T>(path: string, options?: BodylessOptions): Promise<T>;
  getPage<T>(path: string, options?: BodylessOptions): Promise<ApiPage<T>>;
  post<T>(path: string, body?: unknown, options?: BodylessOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: BodylessOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: BodylessOptions): Promise<T>;
  delete<T>(path: string, options?: BodylessOptions): Promise<T>;
  /**
   * Rotate the refresh token. Concurrent callers share ONE in-flight `/auth/refresh` call
   * and all receive the same new access token.
   */
  refreshSession(): Promise<string>;
}

/** UUID v4 for `X-Request-Id`. Hermes may lack WebCrypto, so fall back to Math.random. */
export function createRequestId(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  // Correlation identifier only; it is not a secret, so a non-cryptographic source is acceptable.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function appendQuery(
  params: string[],
  key: string,
  value: QueryParamValue | readonly QueryParamValue[],
): void {
  if (Array.isArray(value)) {
    for (const item of value as readonly QueryParamValue[]) {
      appendQuery(params, key, item);
    }
    return;
  }
  if (value === undefined || value === null) {
    return;
  }
  params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
}

function buildUrl(baseUrl: string, path: string, query: ApiRequestOptions['query']): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`API paths must be relative to the base URL and start with "/": ${path}`);
  }
  const params: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    appendQuery(params, key, value);
  }
  return `${baseUrl}${path}${params.length > 0 ? `?${params.join('&')}` : ''}`;
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isErrorEnvelope(payload: unknown): payload is ApiErrorResponse {
  return (
    isRecord(payload) &&
    payload.success === false &&
    isRecord(payload.error) &&
    typeof payload.error.code === 'string' &&
    typeof payload.error.message === 'string'
  );
}

function isSuccessEnvelope(payload: unknown): payload is ApiSuccessResponse<unknown> {
  return isRecord(payload) && payload.success === true && 'data' in payload;
}

function parseRetryAfter(header: string | null): number | null {
  if (header === null || header.trim() === '') {
    return null;
  }
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : null;
}

function fallbackCodeForStatus(status: number): ErrorCode {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 429:
      return 'RATE_LIMITED';
    case 503:
      return 'SERVICE_UNAVAILABLE';
    default:
      return status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST';
  }
}

/** A refresh answer of 400/401/403 is final; 429, 5xx, and transport failures are transient. */
function isRefreshRejection(error: ApiClientError): boolean {
  return error.status === 400 || error.status === 401 || error.status === 403;
}

function isRefreshableAuthFailure(error: unknown): boolean {
  return isApiClientError(error) && error.status === 401 && REFRESHABLE_401_CODES.has(error.code);
}

/** Build an API client bound to one base URL and one session bridge. */
export function createApiClient(config: ApiClientConfig): ApiClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const fetchFn = config.fetchFn ?? ((input: string, init: RequestInit) => fetch(input, init));
  const defaultTimeoutMs = config.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const nextRequestId = config.createRequestId ?? createRequestId;
  let refreshInFlight: Promise<string> | null = null;

  async function send<T>(
    path: string,
    options: ApiRequestOptions,
    accessToken: string | null,
    includeMeta = false,
  ): Promise<T> {
    const requestId = nextRequestId();
    const url = buildUrl(baseUrl, path, options.query);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
      'X-Request-Id': requestId,
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? defaultTimeoutMs);
    const externalSignal = options.signal;
    const forwardAbort = (): void => controller.abort();
    if (externalSignal?.aborted) {
      controller.abort();
    } else {
      externalSignal?.addEventListener('abort', forwardAbort);
    }

    let response: Response;
    let text: string;
    try {
      response = await fetchFn(url, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
      text = await response.text();
    } catch (error) {
      if (timedOut) {
        throw new ApiClientError({
          status: 0,
          code: CLIENT_ERROR_CODES.TIMEOUT,
          message: 'EXTROLY took too long to respond. Please try again.',
          requestId,
        });
      }
      if (externalSignal?.aborted) {
        // Caller cancellation (e.g. TanStack Query): surface the original AbortError.
        throw error;
      }
      throw new ApiClientError({
        status: 0,
        code: CLIENT_ERROR_CODES.NETWORK_ERROR,
        message: "Can't reach EXTROLY right now. Check your connection and try again.",
        requestId,
      });
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', forwardAbort);
    }

    const payload = parseJson(text);
    if (!response.ok) {
      const retryAfterSec = parseRetryAfter(response.headers.get('retry-after'));
      if (isErrorEnvelope(payload)) {
        if (payload.error.code === 'ACCOUNT_SUSPENDED') {
          await config.session.onAccountSuspended?.();
        }
        throw new ApiClientError({
          status: response.status,
          code: payload.error.code,
          message: payload.error.message,
          details: Array.isArray(payload.error.details) ? payload.error.details : [],
          requestId: payload.error.requestId || requestId,
          retryAfterSec,
        });
      }
      throw new ApiClientError({
        status: response.status,
        code: fallbackCodeForStatus(response.status),
        message: `Request failed with status ${response.status}.`,
        requestId,
        retryAfterSec,
      });
    }

    if (response.status === 204 || text.length === 0) {
      return undefined as T;
    }
    if (isSuccessEnvelope(payload)) {
      return (includeMeta ? payload : payload.data) as T;
    }
    throw new ApiClientError({
      status: response.status,
      code: CLIENT_ERROR_CODES.INVALID_RESPONSE,
      message: 'Received an unexpected response from EXTROLY.',
      requestId,
    });
  }

  async function expireSession(
    reason: SessionExpiryReason,
    source?: ApiClientError,
  ): Promise<never> {
    await config.session.onSessionExpired(reason);
    throw new ApiClientError({
      status: source?.status ?? 401,
      code: CLIENT_ERROR_CODES.SESSION_EXPIRED,
      message: 'Your session expired. Please sign in again.',
      requestId: source?.requestId ?? null,
    });
  }

  async function performRefresh(): Promise<string> {
    const refreshToken = await config.session.getRefreshToken();
    if (!refreshToken) {
      return expireSession('missing_refresh_token');
    }

    let tokens: TokenPairResponse;
    try {
      tokens = await send<TokenPairResponse>(
        REFRESH_PATH,
        { method: 'POST', body: { refreshToken } },
        null,
      );
    } catch (error) {
      if (isApiClientError(error) && isRefreshRejection(error)) {
        // Includes TOKEN_REUSE_DETECTED: the server already revoked the whole token family.
        return expireSession('refresh_rejected', error);
      }
      // Offline / timeout / 5xx: keep the stored session so the user can retry later.
      throw error;
    }

    if (
      !tokens ||
      typeof tokens.accessToken !== 'string' ||
      typeof tokens.refreshToken !== 'string'
    ) {
      throw new ApiClientError({
        status: 200,
        code: CLIENT_ERROR_CODES.INVALID_RESPONSE,
        message: 'Received an unexpected session response from EXTROLY.',
      });
    }

    // The bridge writes SecureStore before publishing the access token, so replayed requests
    // never run while the device still holds the already-consumed refresh token.
    await config.session.onTokensRefreshed(tokens);
    return tokens.accessToken;
  }

  function refreshSession(): Promise<string> {
    if (!refreshInFlight) {
      refreshInFlight = performRefresh().finally(() => {
        refreshInFlight = null;
      });
    }
    return refreshInFlight;
  }

  async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
    includeMeta = false,
  ): Promise<T> {
    const useAuth = options.auth !== false;
    const tokenUsed = useAuth ? config.session.getAccessToken() : null;

    try {
      return await send<T>(path, options, tokenUsed, includeMeta);
    } catch (error) {
      if (!useAuth || !isRefreshableAuthFailure(error)) {
        throw error;
      }
      // Another request may have rotated tokens while this one was in flight: reuse that
      // token instead of spending (and racing) the refresh token a second time.
      const currentToken = config.session.getAccessToken();
      const replayToken =
        currentToken && currentToken !== tokenUsed ? currentToken : await refreshSession();
      // Exactly one replay per request; a second 401 is returned to the caller.
      return send<T>(path, options, replayToken, includeMeta);
    }
  }

  return {
    request,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    getPage: async <T>(path: string, options?: BodylessOptions): Promise<ApiPage<T>> => {
      const response = await request<ApiSuccessResponse<T[]>>(
        path,
        { ...options, method: 'GET' },
        true,
      );
      return {
        items: response.data,
        cursor: response.meta.cursor ?? null,
        hasMore: response.meta.hasMore === true,
      };
    },
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
    refreshSession,
  };
}

const signedOutBridge: SessionBridge = {
  getAccessToken: () => null,
  getRefreshToken: async () => null,
  onTokensRefreshed: async () => undefined,
  onSessionExpired: async () => undefined,
};

let activeBridge: SessionBridge = signedOutBridge;

/** Called once by the auth feature to connect the shared client to the session stores. */
export function registerSessionBridge(bridge: SessionBridge): void {
  activeBridge = bridge;
}

/** App-wide client for `EXPO_PUBLIC_API_URL`. */
export const apiClient: ApiClient = createApiClient({
  baseUrl: mobileEnv.apiUrl,
  session: {
    getAccessToken: () => activeBridge.getAccessToken(),
    getRefreshToken: () => activeBridge.getRefreshToken(),
    onTokensRefreshed: (tokens) => activeBridge.onTokensRefreshed(tokens),
    onSessionExpired: (reason) => activeBridge.onSessionExpired(reason),
    onAccountSuspended: async () => activeBridge.onAccountSuspended?.(),
  },
});
