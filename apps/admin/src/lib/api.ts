import type { AuthMe, AuthSessionResponse } from '@extroly/contracts';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';
const LEGACY_AUTH_KEYS = [
  'extroly_admin_access_token',
  'extroly_admin_refresh_token',
  'extroly_admin_user',
  'extroly_admin_persist',
] as const;

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  user: AuthMe;
}

export const ADMIN_SESSION_EXPIRED_EVENT = 'extroly-admin-session-expired';

// Admin credentials stay in this page's memory. Reloading the page requires a fresh sign-in.
let activeAdminSession: AdminSession | null = null;

function removeLegacyStoredTokens(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      for (const key of LEGACY_AUTH_KEYS) storage.removeItem(key);
    }
  } catch {
    // Storage may be disabled by the browser; current code does not write credentials there.
  }
}

removeLegacyStoredTokens();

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

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name.replace(/([.*+?^${}()|[\]\\/])/g, '\\$1')}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function getSessionFromCookies(): AdminSession | null {
  const accessToken = getCookie('extroly_admin_access_token');
  const refreshToken = getCookie('extroly_admin_refresh_token');
  if (!accessToken || !refreshToken) return null;
  // User info is not stored in cookies; fetch /me when needed.
  return { accessToken, refreshToken, user: null as unknown as AuthMe };
}

export function getAdminSession(): AdminSession | null {
  return activeAdminSession ?? getSessionFromCookies();
}

export function setAdminSession(session: AuthSessionResponse): void {
  activeAdminSession = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: session.user,
  };
}

export function clearAdminSession(): void {
  activeAdminSession = null;
}

function expireAdminSession(): void {
  clearAdminSession();
  window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const current = getAdminSession();
    if (!current?.refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        expireAdminSession();
        return null;
      }
      const json = (await res.json()) as {
        data?: { accessToken?: string; refreshToken?: string };
      };
      const newAccess = json.data?.accessToken;
      const newRefresh = json.data?.refreshToken;
      if (!newAccess || !newRefresh) {
        expireAdminSession();
        return null;
      }
      activeAdminSession = { ...current, accessToken: newAccess, refreshToken: newRefresh };
      return newAccess;
    } catch {
      expireAdminSession();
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
      credentials: 'include',
    });
  };

  const session = getAdminSession();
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
  const session = getAdminSession();
  const res = await fetch(url.toString(), {
    headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    credentials: 'include',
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
