import type { AuthMe, AuthSessionResponse } from '@extroly/contracts';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

const ACCESS_KEY = 'extroly_admin_access_token';
const REFRESH_KEY = 'extroly_admin_refresh_token';
const USER_KEY = 'extroly_admin_user';
const PERSIST_KEY = 'extroly_admin_persist';

export interface StoredAdminSession {
  accessToken: string;
  refreshToken: string;
  user: AuthMe;
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

function activeStorage(): Storage {
  if (localStorage.getItem(PERSIST_KEY) === 'true') {
    return localStorage;
  }
  return sessionStorage;
}

export function getStoredSession(): StoredAdminSession | null {
  for (const store of [localStorage, sessionStorage]) {
    const accessToken = store.getItem(ACCESS_KEY);
    const refreshToken = store.getItem(REFRESH_KEY);
    const userRaw = store.getItem(USER_KEY);
    if (accessToken && refreshToken && userRaw) {
      try {
        return { accessToken, refreshToken, user: JSON.parse(userRaw) as AuthMe };
      } catch {
        clearStoredSession();
      }
    }
  }
  return null;
}

export function setStoredSession(session: AuthSessionResponse, keepSignedIn: boolean): void {
  clearStoredSession();
  localStorage.setItem(PERSIST_KEY, keepSignedIn ? 'true' : 'false');
  const store = keepSignedIn ? localStorage : sessionStorage;
  store.setItem(ACCESS_KEY, session.accessToken);
  store.setItem(REFRESH_KEY, session.refreshToken);
  store.setItem(USER_KEY, JSON.stringify(session.user));
}

export function clearStoredSession(): void {
  for (const store of [localStorage, sessionStorage]) {
    store.removeItem(ACCESS_KEY);
    store.removeItem(REFRESH_KEY);
    store.removeItem(USER_KEY);
  }
  localStorage.removeItem(PERSIST_KEY);
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const current = getStoredSession();
    if (!current?.refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        clearStoredSession();
        return null;
      }
      const json = (await res.json()) as {
        data?: { accessToken?: string; refreshToken?: string };
      };
      const newAccess = json.data?.accessToken;
      const newRefresh = json.data?.refreshToken;
      if (!newAccess || !newRefresh) {
        clearStoredSession();
        return null;
      }
      const store = activeStorage();
      store.setItem(ACCESS_KEY, newAccess);
      store.setItem(REFRESH_KEY, newRefresh);
      return newAccess;
    } catch {
      clearStoredSession();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined>;
    auth?: boolean;
  } = {},
): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (options.query) {
    for (const [key, val] of Object.entries(options.query)) {
      if (val !== undefined && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const doFetch = async (token: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.auth !== false && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  };

  const session = getStoredSession();
  let res = await doFetch(session?.accessToken ?? null);

  if (res.status === 401 && options.auth !== false && session?.refreshToken) {
    const renewed = await refreshAccessToken();
    if (renewed) {
      res = await doFetch(renewed);
    }
  }

  if (!res.ok) {
    let code = 'HTTP_ERROR';
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: { code?: string; message?: string } };
      code = errBody.error?.code ?? code;
      message = errBody.error?.message ?? message;
    } catch {
      /* ignore JSON parse error */
    }
    throw new AdminApiError(res.status, code, message);
  }

  const json = (await res.json()) as { data?: T };
  return (json.data ?? json) as T;
}

export async function downloadAdminCsv(
  path: string,
  filename: string,
  query?: Record<string, string | number | boolean | undefined>,
): Promise<void> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }
  const session = getStoredSession();
  const res = await fetch(url.toString(), {
    headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
  });
  if (!res.ok) {
    throw new AdminApiError(res.status, 'CSV_EXPORT_FAILED', 'Could not export CSV report.');
  }
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}
