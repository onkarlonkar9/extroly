import type { AuthMe } from '@extroly/contracts';
import * as SecureStore from 'expo-secure-store';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { REFRESH_TOKEN_KEY } from '../../../shared/api/tokenStorage';
import { resolveAuthRedirect, sanitizeDeepLinkPath } from '../routing';
import { useAuthStore } from '../store/authStore';

const VERIFIED_ONBOARDED: AuthMe = {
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

const originalFetch = globalThis.fetch;

beforeEach(async () => {
  await act(async () => {
    useAuthStore.setState({
      status: 'unauthenticated',
      accessToken: null,
      userMeta: null,
      pendingDeepLinkPath: null,
      sessionExpiredNotice: false,
      bootstrapError: null,
    });
  });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  jest.clearAllMocks();
});

describe('deep-link allowlist', () => {
  it.each([
    '/activities/act-42',
    '/chat/thread_9',
    '/communities',
    '/connections/',
    '/notifications',
  ])('accepts %s', (path) => {
    expect(sanitizeDeepLinkPath(path)).toBe(path);
  });

  it.each([
    '/',
    '/settings',
    '/(tabs)',
    '/activitiesX',
    '/activities/../settings',
    '//evil.example/activities',
    'https://evil.example/activities/1',
    'javascript:alert(1)',
    '/activities?next=https://evil.example',
    '/activities/%2e%2e',
    `/activities/${'a'.repeat(300)}`,
    42,
    null,
  ])('rejects %p', (path) => {
    expect(sanitizeDeepLinkPath(path)).toBeNull();
  });

  it('stashes a protected deep link, then resumes it once authenticated', () => {
    const away = resolveAuthRedirect({
      status: 'unauthenticated',
      segments: ['activities', '[id]'],
      pathname: '/activities/act-42',
      pendingDeepLinkPath: null,
    });
    expect(away).toEqual({
      redirectTo: '/(auth)/welcome',
      stashPath: '/activities/act-42',
      clearPending: false,
    });

    const resume = resolveAuthRedirect({
      status: 'authenticated',
      segments: ['(auth)', 'sign-in'],
      pathname: '/sign-in',
      pendingDeepLinkPath: '/activities/act-42',
    });
    expect(resume).toEqual({
      redirectTo: '/activities/act-42',
      stashPath: null,
      clearPending: false,
    });

    const arrived = resolveAuthRedirect({
      status: 'authenticated',
      segments: ['activities', '[id]'],
      pathname: '/activities/act-42',
      pendingDeepLinkPath: '/activities/act-42',
    });
    expect(arrived).toEqual({ redirectTo: null, stashPath: null, clearPending: true });
  });

  it('does not stash non-allowlisted routes', () => {
    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        segments: ['settings'],
        pathname: '/settings',
        pendingDeepLinkPath: null,
      }).stashPath,
    ).toBeNull();
  });
});

describe('root auth gate (app/_layout.tsx)', () => {
  it('redirects an unauthenticated deep link to Welcome, then resumes it after sign-in', async () => {
    const router = await renderRouter('./app', { initialUrl: '/activities/act-42' });

    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-AUTH-02')).toBeTruthy();
    });
    expect(router.getPathname()).toBe('/welcome');
    expect(useAuthStore.getState().pendingDeepLinkPath).toBe('/activities/act-42');

    await act(async () => {
      useAuthStore.getState().setSession({ accessToken: 'access-1', userMeta: VERIFIED_ONBOARDED });
    });

    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-ACT-01')).toBeTruthy();
    });
    expect(router.getPathname()).toBe('/activities/act-42');
    await waitFor(() => {
      expect(useAuthStore.getState().pendingDeepLinkPath).toBeNull();
    });
  });

  it('routes an unverified session to OTP and an un-onboarded one to onboarding', async () => {
    await act(async () => {
      useAuthStore.setState({ status: 'needs_verification' });
    });
    const router = await renderRouter('./app', { initialUrl: '/' });
    await waitFor(() => {
      expect(router.getPathname()).toBe('/verify-otp');
    });

    await act(async () => {
      useAuthStore.setState({ status: 'needs_onboarding' });
    });
    await waitFor(() => {
      expect(router.getPathname()).toBe('/about-you');
    });
  });

  it('cold start without a stored session goes from splash to Welcome', async () => {
    await act(async () => {
      useAuthStore.setState({ status: 'bootstrapping' });
    });

    const router = await renderRouter('./app', { initialUrl: '/' });

    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-AUTH-02')).toBeTruthy();
    });
    expect(router.getPathname()).toBe('/welcome');
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith(REFRESH_TOKEN_KEY, expect.anything());
  });

  it('offline cold start with a stored session shows Retry instead of signing out', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('refresh-stored');
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await act(async () => {
      useAuthStore.setState({ status: 'bootstrapping' });
    });

    await renderRouter('./app', { initialUrl: '/' });

    await waitFor(() => {
      expect(screen.getByTestId('bootstrap-recovery')).toBeTruthy();
    });
    expect(screen.getByText("Couldn't reach EXTROLY")).toBeTruthy();
    expect(screen.getByLabelText('Retry')).toBeTruthy();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(useAuthStore.getState().bootstrapError?.code).toBe('NETWORK_ERROR');
  });
});
