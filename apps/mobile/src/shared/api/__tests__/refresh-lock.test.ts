/**
 * @jest-environment node
 */
// Node environment: msw/node exports nothing under the `react-native` export condition, and this
// suite exercises plain fetch + stores without rendering.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthMe } from '@extroly/contracts';
import { persistQueryClientSave } from '@tanstack/react-query-persist-client';
import * as SecureStore from 'expo-secure-store';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { bootstrapSession, establishSession, logout } from '../../../features/auth/session';
import { useAuthStore } from '../../../features/auth/store/authStore';
import { mobileEnv } from '../../config/env';
import { apiClient } from '../client';
import { appQueryClient, QUERY_CACHE_STORAGE_KEY, queryPersistOptions } from '../queryClient';
import { REFRESH_TOKEN_KEY } from '../tokenStorage';
import { ApiClientError } from '../types';

const API = mobileEnv.apiUrl.replace(/\/+$/, '');
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ME: AuthMe = {
  id: '6f1c2d3e-0000-4000-8000-000000000001',
  email: 'aarav.mehta@extroly.local',
  displayName: 'Aarav',
  role: 'MEMBER',
  status: 'ACTIVE',
  emailVerified: true,
  onboardingCompleted: true,
  neighborhoodId: null,
  lifetimeJoinsCount: 0,
};

/** In-memory keychain standing in for expo-secure-store. */
const keychain = new Map<string, string>();

/** Server-side session state. */
const server = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  refreshCalls: 0,
  refreshMode: 'rotate' as 'rotate' | 'reuse' | 'network' | 'server_error',
  me: ME,
  /** Refresh token in the keychain at the moment each replayed request arrived. */
  keychainAtReplay: [] as (string | undefined)[],
  requestIds: [] as string[],
};

function errorBody(code: string, message: string, details: unknown[] = []) {
  return {
    success: false,
    error: { code, message, details, requestId: 'srv-req-1', timestamp: new Date().toISOString() },
  };
}

function ok<T>(data: T) {
  return HttpResponse.json({ success: true, data, meta: { requestId: 'srv-req-ok' } });
}

const mswServer = setupServer(
  http.post(`${API}/auth/refresh`, async ({ request }) => {
    server.refreshCalls += 1;
    // Hold the response so every concurrent 401 piles up behind the in-flight refresh.
    await delay(40);
    if (server.refreshMode === 'network') {
      return HttpResponse.error();
    }
    if (server.refreshMode === 'server_error') {
      return HttpResponse.json(errorBody('SERVICE_UNAVAILABLE', 'Down'), { status: 503 });
    }
    const body = (await request.json()) as { refreshToken?: string };
    if (server.refreshMode === 'reuse' || body.refreshToken !== server.refreshToken) {
      return HttpResponse.json(errorBody('TOKEN_REUSE_DETECTED', 'Session revoked.'), {
        status: 401,
      });
    }
    const generation = Number(server.refreshToken.split('-')[1]) + 1;
    server.accessToken = `access-${generation}`;
    server.refreshToken = `refresh-${generation}`;
    return ok({
      accessToken: server.accessToken,
      refreshToken: server.refreshToken,
      expiresIn: 900,
    });
  }),
  http.get(`${API}/me/feed/:n`, ({ request, params }) => {
    server.requestIds.push(request.headers.get('x-request-id') ?? '');
    if (request.headers.get('authorization') !== `Bearer ${server.accessToken}`) {
      return HttpResponse.json(errorBody('TOKEN_INVALID', 'Access token expired.'), {
        status: 401,
      });
    }
    server.keychainAtReplay.push(keychain.get(REFRESH_TOKEN_KEY));
    return ok({ n: Number(params.n) });
  }),
  http.get(`${API}/auth/me`, ({ request }) => {
    if (request.headers.get('authorization') !== `Bearer ${server.accessToken}`) {
      return HttpResponse.json(errorBody('TOKEN_INVALID', 'Access token expired.'), {
        status: 401,
      });
    }
    return ok(server.me);
  }),
  http.post(`${API}/auth/change-password`, () =>
    HttpResponse.json(errorBody('WRONG_PASSWORD', 'Current password is incorrect.'), {
      status: 401,
    }),
  ),
  http.post(`${API}/auth/logout`, () => ok({ loggedOut: true })),
  http.get(`${API}/activities/limited`, () =>
    HttpResponse.json(
      errorBody('RATE_LIMITED', 'Slow down.', [{ field: 'root', message: 'Too many requests' }]),
      { status: 429, headers: { 'Retry-After': '42' } },
    ),
  ),
);

beforeAll(() => mswServer.listen({ onUnhandledRequest: 'error' }));
afterAll(() => {
  mswServer.close();
  // Drop cached queries so their gcTime timers do not keep the worker alive.
  appQueryClient.clear();
});

beforeEach(async () => {
  keychain.clear();
  keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
  jest
    .mocked(SecureStore.getItemAsync)
    .mockImplementation(async (key) => keychain.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => {
    keychain.set(key, value);
  });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (key) => {
    keychain.delete(key);
  });

  Object.assign(server, {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    refreshCalls: 0,
    refreshMode: 'rotate',
    me: ME,
    keychainAtReplay: [],
    requestIds: [],
  });

  appQueryClient.clear();
  await AsyncStorage.clear();
  // The device still holds an access token that the server has since expired.
  useAuthStore.setState({
    status: 'authenticated',
    accessToken: 'access-expired',
    userMeta: ME,
    pendingDeepLinkPath: null,
    sessionExpiredNotice: false,
    bootstrapError: null,
  });
});

afterEach(() => {
  mswServer.resetHandlers();
  jest.clearAllMocks();
});

function fireFiveRequests() {
  return Promise.allSettled(
    [1, 2, 3, 4, 5].map((n) => apiClient.get<{ n: number }>(`/me/feed/${n}`)),
  );
}

describe('single-flight 401 refresh lock', () => {
  it('runs /auth/refresh exactly once for 5 concurrent 401s and replays all 5 with the new token', async () => {
    const results = await fireFiveRequests();

    expect(server.refreshCalls).toBe(1);
    expect(results.map((r) => r.status)).toEqual(Array(5).fill('fulfilled'));
    expect(results.map((r) => (r as PromiseFulfilledResult<{ n: number }>).value.n).sort()).toEqual(
      [1, 2, 3, 4, 5],
    );

    // Rotated refresh token reached SecureStore before any replay hit the server.
    expect(server.keychainAtReplay).toEqual(Array(5).fill('refresh-2'));
    expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      REFRESH_TOKEN_KEY,
      'refresh-2',
      expect.anything(),
    );
    expect(useAuthStore.getState().accessToken).toBe('access-2');
    expect(useAuthStore.getState().status).toBe('authenticated');

    // 5 originals + 5 replays, each with its own UUID correlation id.
    expect(server.requestIds).toHaveLength(10);
    expect(server.requestIds.every((id) => UUID_V4.test(id))).toBe(true);
    expect(new Set(server.requestIds).size).toBe(10);
  });

  it('reuses a token rotated by another request instead of refreshing a second time', async () => {
    await apiClient.get('/me/feed/1');
    expect(server.refreshCalls).toBe(1);

    // A request still carrying the pre-rotation token must not spend refresh-2 again.
    useAuthStore.setState({ accessToken: 'access-expired' });
    const pending = apiClient.get<{ n: number }>('/me/feed/2');
    useAuthStore.setState({ accessToken: 'access-2' });
    await expect(pending).resolves.toEqual({ n: 2 });
    expect(server.refreshCalls).toBe(1);
  });

  it('on TOKEN_REUSE_DETECTED clears SecureStore and the query cache and flags "Session expired"', async () => {
    server.refreshMode = 'reuse';
    appQueryClient.setQueryData(['activities', 'feed'], { items: ['private-plan'] });

    const results = await fireFiveRequests();

    expect(server.refreshCalls).toBe(1);
    for (const result of results) {
      expect(result.status).toBe('rejected');
      const reason = (result as PromiseRejectedResult).reason as ApiClientError;
      expect(reason).toBeInstanceOf(ApiClientError);
      expect(reason.code).toBe('SESSION_EXPIRED');
    }

    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(REFRESH_TOKEN_KEY, expect.anything());
    expect(appQueryClient.getQueryCache().getAll()).toHaveLength(0);

    const auth = useAuthStore.getState();
    expect(auth.sessionExpiredNotice).toBe(true);
    expect(auth.status).toBe('unauthenticated');
    expect(auth.accessToken).toBeNull();
    expect(auth.userMeta).toBeNull();
  });

  it.each(['network', 'server_error'] as const)(
    'keeps the stored session when refresh fails transiently (%s)',
    async (mode) => {
      server.refreshMode = mode;
      appQueryClient.setQueryData(['activities', 'feed'], { items: ['cached-plan'] });

      const results = await fireFiveRequests();

      expect(server.refreshCalls).toBe(1);
      const codes = results.map(
        (r) => ((r as PromiseRejectedResult).reason as ApiClientError).code,
      );
      expect(codes).toEqual(
        Array(5).fill(mode === 'network' ? 'NETWORK_ERROR' : 'SERVICE_UNAVAILABLE'),
      );

      expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
      expect(appQueryClient.getQueryData(['activities', 'feed'])).toEqual({
        items: ['cached-plan'],
      });
      expect(useAuthStore.getState().sessionExpiredNotice).toBe(false);
      expect(useAuthStore.getState().status).toBe('authenticated');
    },
  );

  it('does not refresh on credential 401s such as WRONG_PASSWORD', async () => {
    useAuthStore.setState({ accessToken: 'access-1' });

    await expect(
      apiClient.post('/auth/change-password', { currentPassword: 'x', newPassword: 'y' }),
    ).rejects.toMatchObject({ status: 401, code: 'WRONG_PASSWORD' });
    expect(server.refreshCalls).toBe(0);
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
  });

  it('parses error envelopes into typed ApiClientError with details and Retry-After', async () => {
    const error = (await apiClient
      .get('/activities/limited')
      .catch((e: unknown) => e)) as ApiClientError;

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Slow down.',
      requestId: 'srv-req-1',
      retryAfterSec: 42,
      details: [{ field: 'root', message: 'Too many requests' }],
    });
    expect(server.refreshCalls).toBe(0);
  });
});

describe('session bootstrap', () => {
  beforeEach(() => {
    useAuthStore.setState({ status: 'bootstrapping', accessToken: null, userMeta: null });
  });

  it('hydrates SecureStore -> /auth/refresh -> /auth/me and routes by onboarding state', async () => {
    server.me = { ...ME, onboardingCompleted: false };

    await bootstrapSession();

    const auth = useAuthStore.getState();
    expect(server.refreshCalls).toBe(1);
    expect(auth.status).toBe('needs_onboarding');
    expect(auth.accessToken).toBe('access-2');
    expect(auth.userMeta?.email).toBe(ME.email);
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-2');
  });

  it('goes straight to unauthenticated without network calls when no refresh token is stored', async () => {
    keychain.clear();

    await bootstrapSession();

    expect(server.refreshCalls).toBe(0);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().sessionExpiredNotice).toBe(false);
  });

  it('offers Retry instead of logging out when the cold start is offline', async () => {
    server.refreshMode = 'network';

    await bootstrapSession();

    const auth = useAuthStore.getState();
    expect(auth.status).toBe('bootstrapping');
    expect(auth.bootstrapError?.code).toBe('NETWORK_ERROR');
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');

    // Retry once connectivity returns.
    server.refreshMode = 'rotate';
    await bootstrapSession();
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().bootstrapError).toBeNull();
  });

  it('signs out with the "Session expired" notice when the stored refresh token was revoked', async () => {
    server.refreshMode = 'reuse';

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().sessionExpiredNotice).toBe(true);
    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
  });
});

describe('token storage boundaries', () => {
  it('establishSession keeps the refresh token in SecureStore only; logout wipes everything', async () => {
    useAuthStore.setState({ status: 'unauthenticated', accessToken: null, userMeta: null });
    keychain.clear();

    await establishSession({
      accessToken: 'access-login',
      refreshToken: 'refresh-login',
      expiresIn: 900,
      user: ME,
      onboardingCompleted: true,
      nextRoute: '/(tabs)',
    });

    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-login');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      accessToken: 'access-login',
    });
    expect(JSON.stringify(useAuthStore.getState())).not.toContain('refresh-login');
    // No persist middleware on the auth store.
    expect('persist' in useAuthStore).toBe(false);

    await logout();
    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      accessToken: null,
      sessionExpiredNotice: false,
    });
  });

  it('dehydrates only opted-in queries to AsyncStorage and never any token', async () => {
    useAuthStore.setState({ accessToken: 'access-1' });
    await apiClient.get('/me/feed/1');
    await appQueryClient.prefetchQuery({
      queryKey: ['activities', 'feed', 'public'],
      queryFn: () => ({ items: ['public-cached-plan'] }),
      meta: { persist: true },
    });
    await appQueryClient.prefetchQuery({
      queryKey: ['chat', 'threads'],
      queryFn: () => ({ items: ['private-thread'] }),
    });
    await appQueryClient.prefetchQuery({
      queryKey: ['auth', 'me'],
      queryFn: () => ME,
      meta: { persist: true },
    });

    await persistQueryClientSave({
      queryClient: appQueryClient,
      persister: queryPersistOptions.persister,
      buster: queryPersistOptions.buster,
      dehydrateOptions: queryPersistOptions.dehydrateOptions,
    });

    const stored = (await AsyncStorage.getItem(QUERY_CACHE_STORAGE_KEY)) ?? '';
    expect(stored).toContain('public-cached-plan');
    expect(stored).not.toContain('private-thread');
    expect(stored).not.toContain(ME.email);

    const allKeys = await AsyncStorage.getAllKeys();
    const everything = JSON.stringify(await AsyncStorage.multiGet(allKeys));
    expect(everything).not.toMatch(/access-\d|refresh-\d|accessToken|refreshToken/);
  });
});
