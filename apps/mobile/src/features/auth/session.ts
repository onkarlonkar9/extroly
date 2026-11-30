import type { AuthMe, AuthSessionResponse } from '@extroly/contracts';
import { apiClient, registerSessionBridge, type SessionBridge } from '../../shared/api/client';
import { clearQueryCache } from '../../shared/api/queryClient';
import {
  deleteRefreshToken,
  readRefreshToken,
  writeRefreshToken,
} from '../../shared/api/tokenStorage';
import { ApiClientError, CLIENT_ERROR_CODES, isApiClientError } from '../../shared/api/types';
import { useAuthStore } from './store/authStore';
import { usePushTokenStore } from '../notifications/store/pushTokenStore';

/** Cold-start budget before the splash gives way to a Retry screen. */
export const BOOTSTRAP_TIMEOUT_MS = 10_000;

/** Wipe every trace of the session: SecureStore, query cache (memory + disk), auth store. */
export async function clearLocalSession(options: { expired?: boolean } = {}): Promise<void> {
  await deleteRefreshToken();
  await clearQueryCache();
  usePushTokenStore.getState().clearExpoToken();
  useAuthStore.getState().resetSession({ expired: options.expired === true });
}

export const sessionBridge: SessionBridge = {
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: readRefreshToken,
  onTokensRefreshed: async (tokens) => {
    await writeRefreshToken(tokens.refreshToken);
    useAuthStore.getState().setAccessToken(tokens.accessToken);
  },
  onSessionExpired: (reason) => clearLocalSession({ expired: reason === 'refresh_rejected' }),
  onAccountSuspended: async () => {
    await clearLocalSession();
    useAuthStore
      .getState()
      .setAccountStandingNotice(
        'Your account is suspended. You can’t use EXTROLY while this restriction is active. Contact support if you think this is a mistake.',
      );
  },
};

registerSessionBridge(sessionBridge);

/** Store a session returned by `/auth/login` or `/auth/verify-otp` (used by TASK-012 screens). */
export async function establishSession(session: AuthSessionResponse): Promise<void> {
  // Persist first: if the keychain write fails the user is not half-signed-in.
  await writeRefreshToken(session.refreshToken);
  useAuthStore.getState().setSession({ accessToken: session.accessToken, userMeta: session.user });
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new ApiClientError({
          status: 0,
          code: CLIENT_ERROR_CODES.TIMEOUT,
          message: 'EXTROLY is taking too long to start. Check your connection and retry.',
        }),
      );
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function hydrateSession(): Promise<void> {
  const refreshToken = await readRefreshToken();
  if (!refreshToken) {
    useAuthStore.getState().resetSession();
    return;
  }

  try {
    await withTimeout(
      (async () => {
        await apiClient.refreshSession();
        const me = await apiClient.get<AuthMe>('/auth/me');
        const { accessToken } = useAuthStore.getState();
        if (!accessToken) {
          throw new ApiClientError({
            status: 401,
            code: CLIENT_ERROR_CODES.SESSION_EXPIRED,
            message: 'Your session expired. Please sign in again.',
          });
        }
        useAuthStore.getState().setSession({ accessToken, userMeta: me });
      })(),
      BOOTSTRAP_TIMEOUT_MS,
    );
  } catch (error) {
    if (isApiClientError(error) && error.code === CLIENT_ERROR_CODES.SESSION_EXPIRED) {
      // The refresh bridge already cleared SecureStore, the cache, and set the notice.
      if (useAuthStore.getState().status !== 'unauthenticated') {
        await clearLocalSession({ expired: true });
      }
      return;
    }
    if (isApiClientError(error) && (error.status === 401 || error.status === 403)) {
      // `/auth/me` rejected a freshly refreshed token (e.g. account banned meanwhile).
      await clearLocalSession({ expired: true });
      return;
    }
    // Offline, timeout, or 5xx: keep the refresh token and offer Retry instead of logging out.
    useAuthStore.getState().setBootstrapError({
      code: isApiClientError(error) ? error.code : CLIENT_ERROR_CODES.NETWORK_ERROR,
      message: isApiClientError(error)
        ? error.message
        : "Can't reach EXTROLY right now. Check your connection and try again.",
    });
  }
}

let bootstrapInFlight: Promise<void> | null = null;

/**
 * Cold-start hydration: SecureStore refresh token -> `/auth/refresh` -> `/auth/me`.
 * Concurrent calls (StrictMode double effects, Retry taps) share one run.
 */
export function bootstrapSession(): Promise<void> {
  if (!bootstrapInFlight) {
    useAuthStore.setState({ status: 'bootstrapping', bootstrapError: null });
    bootstrapInFlight = hydrateSession().finally(() => {
      bootstrapInFlight = null;
    });
  }
  return bootstrapInFlight;
}

/** Revoke the session server-side (best effort), then wipe local state. */
export async function logout(options: { pushToken?: string } = {}): Promise<void> {
  const refreshToken = await readRefreshToken();
  if (refreshToken && useAuthStore.getState().accessToken) {
    try {
      await apiClient.post<{ loggedOut: true }>('/auth/logout', {
        refreshToken,
        ...(options.pushToken ? { pushToken: options.pushToken } : {}),
      });
    } catch {
      // Offline or already revoked: local sign-out must still succeed.
    }
  }
  await clearLocalSession();
}
