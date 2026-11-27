import { create } from 'zustand';

export type AuthBootstrapStatus =
  'loading' | 'unauthenticated' | 'unverified' | 'onboarding' | 'authenticated';

export interface AuthSessionState {
  status: AuthBootstrapStatus;
  pendingDeepLink: string | null;
  setStatus: (status: AuthBootstrapStatus) => void;
  setPendingDeepLink: (path: string | null) => void;
  resetSessionShell: () => void;
}

/**
 * Pure client-side auth bootstrap metadata store (no server entities stored here).
 * Defaults to 'authenticated' during TASK-003 navigation-shell scaffolding until TASK-011 wires
 * SecureStore refresh hydration and live session checks.
 */
export const useAuthSessionStore = create<AuthSessionState>((set) => ({
  status: 'authenticated',
  pendingDeepLink: null,
  setStatus: (status) => set({ status }),
  setPendingDeepLink: (pendingDeepLink) => set({ pendingDeepLink }),
  resetSessionShell: () => set({ status: 'unauthenticated', pendingDeepLink: null }),
}));

/**
 * Compute required root-layout navigation redirect based on auth state and current route group.
 */
export function resolveAuthRedirectHref(
  status: AuthBootstrapStatus,
  segments: readonly string[],
): string | null {
  if (status === 'loading') {
    return null;
  }

  const firstSegment = segments[0];
  const secondSegment = segments[1];
  const inAuthGroup = firstSegment === '(auth)';
  const inOnboardingGroup = firstSegment === '(onboarding)';

  if (status === 'unauthenticated') {
    return inAuthGroup ? null : '/(auth)/welcome';
  }

  if (status === 'unverified') {
    return inAuthGroup && secondSegment === 'verify-otp' ? null : '/(auth)/verify-otp';
  }

  if (status === 'onboarding') {
    return inOnboardingGroup ? null : '/(onboarding)/about-you';
  }

  if (status === 'authenticated' && (inAuthGroup || inOnboardingGroup)) {
    return '/(tabs)';
  }

  return null;
}
