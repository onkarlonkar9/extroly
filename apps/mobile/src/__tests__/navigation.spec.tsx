import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import {
  act,
  fireEvent,
  renderHook,
  renderRouter,
  screen,
  waitFor,
} from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { EXTROLY_LAUNCH_CITY } from '@extroly/contracts';
import { resolveAuthRedirect } from '../features/auth/routing';
import { useAuthStore, type AuthStatus } from '../features/auth/store/authStore';
import { CANONICAL_CATEGORIES } from '../shared/models/categories';
import { readPublicEnv } from '../shared/config/env';
import { RootErrorBoundary } from '../shared/components/RootErrorBoundary';
import { useKeyboardAndSafeArea } from '../shared/hooks/useKeyboardAndSafeArea';

const originalFetch = globalThis.fetch;

function stubNavigationFetch(): void {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    let data: unknown = {};
    if (url.includes('/profiles/me')) {
      data = {
        id: '6f1c2d3e-0000-4000-8000-000000000001',
        displayName: 'Aarav Mehta',
        bio: null,
        avatarAssetId: null,
        avatarUrl: null,
        neighborhood: { id: 'nb-1', slug: 'baner', name: 'Baner', zone: 'WEST' },
        discoveryRadiusKm: 5,
        profileVisibility: 'EVERYONE',
        onboardingCompletedAt: '2026-11-27T10:00:00.000Z',
        interests: [],
        preferences: {
          preferredGroupSize: 'ANY',
          comfortTags: [],
          availabilitySlots: [],
        },
        stats: {
          lifetimeJoinsCount: 0,
          hostedCompletedCount: 0,
          attendedCount: 0,
          communitiesCount: 0,
          connectionsCount: 0,
        },
        profileCompletionPct: 80,
      };
    } else if (url.includes('/discovery/home')) {
      data = {
        categories: [],
        todayPlans: [],
        recommendedPlans: [],
        nearbyPlans: [],
        trendingPlans: [],
        seedCommunities: [],
        unreadNotificationsCount: 0,
      };
    } else if (url.includes('/communities/invitations/mine') || url.includes('/activities/invitations/mine')) {
      data = [];
    } else if (url.includes('/communities/requests/mine')) {
      data = { outgoing: [], incoming: [] };
    } else if (
      url.includes('/discovery/explore') ||
      url.includes('/activities/me') ||
      url.includes('/messaging/conversations') ||
      url.includes('/notifications') ||
      url.includes('/communities')
    ) {
      data = { items: [], nextCursor: null, hasMore: false };
    }
    return new Response(JSON.stringify({ success: true, data, meta: { requestId: 'test' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}

describe('TASK-003 Mobile Navigation Shell & Foundation', () => {
  beforeEach(async () => {
    stubNavigationFetch();
    await act(async () => {
      useAuthStore.setState({ status: 'authenticated', pendingDeepLinkPath: null });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  });

  it('registers the 5 canonical tabs cleanly, intercepts Create tab press, and hides tabs on pushed routes', async () => {
    const result = await renderRouter('./app', { initialUrl: '/' });

    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-HOME-01')).toBeTruthy();
    });

    for (const category of CANONICAL_CATEGORIES) {
      expect(screen.getByTestId(`home-category-${category.slug}`)).toBeTruthy();
    }

    // Verify all 5 canonical tabs matching Stitch Groups/Communities navigation
    expect(screen.getByLabelText('Home tab')).toBeTruthy();
    expect(screen.getByLabelText('Explore tab')).toBeTruthy();
    expect(screen.getByLabelText('Create plan')).toBeTruthy();
    expect(screen.getByLabelText('Groups tab')).toBeTruthy();
    expect(screen.getByLabelText('Profile tab')).toBeTruthy();

    // Tab switching
    await fireEvent.press(screen.getByLabelText('Explore tab'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-EXP-01')).toBeTruthy();
    });
    expect(screen.getByTestId('explore-category-all')).toBeTruthy();
    for (const category of CANONICAL_CATEGORIES) {
      expect(screen.getByTestId(`explore-category-${category.slug}`)).toBeTruthy();
    }

    await fireEvent.press(screen.getByLabelText('Groups tab'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-COM-01')).toBeTruthy();
    });
    expect(screen.getByTestId('communities-category-all')).toBeTruthy();
    for (const category of CANONICAL_CATEGORIES) {
      expect(screen.getByTestId(`communities-category-${category.slug}`)).toBeTruthy();
    }

    // Intercept Tab 3 Create (+) -> must NOT render blank create-trigger view; opens modal step-1
    await fireEvent.press(screen.getByLabelText('Create plan'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-CRT-01')).toBeTruthy();
    });
    expect(screen.queryByTestId('create-trigger-placeholder')).toBeNull();

    // Close modal back to Groups, then switch to Profile and push Settings (bottom bar hidden)
    await fireEvent.press(screen.getByLabelText('Close activity creation'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-COM-01')).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText('Profile tab'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-PRO-01')).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText('Settings'));
    await waitFor(() => {
      expect(screen.getByTestId('screen-SCR-SET-01')).toBeTruthy();
    });
    expect(result.getPathname()).toBe('/settings');
  });

  it('resolves protected route redirects deterministically without redirect loops', () => {
    const redirect = (status: AuthStatus, segments: string[]) =>
      resolveAuthRedirect({ status, segments, pathname: '/', pendingDeepLinkPath: null })
        .redirectTo;

    expect(redirect('bootstrapping', [])).toBeNull();
    expect(redirect('unauthenticated', ['(tabs)'])).toBe('/(auth)/welcome');
    expect(redirect('unauthenticated', ['(auth)', 'sign-in'])).toBeNull();
    expect(redirect('needs_verification', ['(tabs)'])).toBe('/(auth)/verify-otp');
    expect(redirect('needs_verification', ['(auth)', 'verify-otp'])).toBeNull();
    expect(redirect('needs_onboarding', ['(tabs)'])).toBe('/(onboarding)/about-you');
    expect(redirect('needs_onboarding', ['(onboarding)', 'interests'])).toBeNull();
    expect(redirect('authenticated', ['(auth)', 'welcome'])).toBe('/(tabs)');
    expect(redirect('authenticated', ['(tabs)'])).toBeNull();
  });

  it('validates EXPO_PUBLIC env config and resolves @extroly/contracts cleanly', () => {
    const valid = readPublicEnv({
      EXPO_PUBLIC_API_URL: 'https://api.extroly.in/api/v1',
      EXPO_PUBLIC_WS_URL: 'https://api.extroly.in/realtime',
      EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.test_token',
      MAPBOX_DOWNLOADS_TOKEN: 'sk.secret_should_never_surface',
    });

    expect(valid.isValid).toBe(true);
    expect(valid.warnings).toHaveLength(0);
    expect(valid.config.launchCity).toBe(EXTROLY_LAUNCH_CITY);
    expect(JSON.stringify(valid.config)).not.toContain('sk.secret_should_never_surface');

    const fallback = readPublicEnv({});
    expect(fallback.isValid).toBe(false);
    expect(fallback.warnings.length).toBeGreaterThanOrEqual(3);
    expect(fallback.config.apiUrl).toContain('/api/v1');
  });

  it('computes safe-area keyboard behavior and UI_UX_BRIEF bottom clearance offsets', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 44, left: 0, right: 0, bottom: 34 },
        }}
      >
        {children}
      </SafeAreaProvider>
    );

    const { result } = await renderHook(() => useKeyboardAndSafeArea({ headerOffset: 12 }), {
      wrapper,
    });
    expect(result.current.tabScrollPaddingBottom).toBeGreaterThanOrEqual(96);
    expect(result.current.stickyScrollPaddingBottom).toBeGreaterThanOrEqual(100);
    expect(result.current.topHeaderPaddingTop).toBe(56);
  });

  it('catches subtree errors in RootErrorBoundary and recovers on reset', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let shouldThrow = true;

    function FlakyChild(): React.JSX.Element {
      if (shouldThrow) {
        throw new Error('Simulated crash');
      }
      return <Text testID="recovered-child">Recovered cleanly</Text>;
    }

    await render(
      <RootErrorBoundary>
        <FlakyChild />
      </RootErrorBoundary>,
    );

    expect(screen.getByTestId('root-error-boundary')).toBeTruthy();
    shouldThrow = false;
    await fireEvent.press(screen.getByLabelText('Retry loading EXTROLY'));
    expect(screen.getByTestId('recovered-child')).toBeTruthy();

    consoleSpy.mockRestore();
  });
});
