import type { AuthMe } from '@extroly/contracts';
import { create } from 'zustand';
import { sanitizeDeepLinkPath } from '../routing';

export type AuthStatus =
  'bootstrapping' | 'unauthenticated' | 'needs_verification' | 'needs_onboarding' | 'authenticated';

/** Session identity used for routing decisions. Profile/feed data belongs in TanStack Query. */
export type AuthUserMeta = AuthMe;

export interface BootstrapError {
  code: string;
  message: string;
}

export interface AuthState {
  status: AuthStatus;
  /** Short-lived JWT. RAM only: this store deliberately has no persist middleware. */
  accessToken: string | null;
  userMeta: AuthUserMeta | null;
  /** Validated deep link to resume after the user finishes auth/onboarding. */
  pendingDeepLinkPath: string | null;
  /** Set when a refresh was rejected so Sign In can explain why the user was signed out. */
  sessionExpiredNotice: boolean;
  /** Shown when the API denies access because moderation suspended the account. */
  accountStandingNotice: string | null;
  /** Set when cold-start hydration failed transiently (offline, timeout, 5xx). */
  bootstrapError: BootstrapError | null;

  setAccessToken: (accessToken: string | null) => void;
  /** Mark the session as signed in and route by verification/onboarding state. */
  setSession: (session: { accessToken: string; userMeta: AuthUserMeta }) => void;
  setUserMeta: (userMeta: AuthUserMeta) => void;
  setStatus: (status: AuthStatus) => void;
  /** Stores the path only if it passes the deep-link allowlist; returns whether it was kept. */
  setPendingDeepLinkPath: (path: string | null) => boolean;
  setBootstrapError: (error: BootstrapError | null) => void;
  dismissSessionExpiredNotice: () => void;
  setAccountStandingNotice: (notice: string | null) => void;
  /** Forget the in-memory session. `expired` raises the "Session expired" notice. */
  resetSession: (options?: { expired?: boolean }) => void;
}

/** Route state implied by the server's view of the account. */
export function statusForUser(
  user: Pick<AuthMe, 'emailVerified' | 'onboardingCompleted'>,
): AuthStatus {
  if (!user.emailVerified) {
    return 'needs_verification';
  }
  return user.onboardingCompleted ? 'authenticated' : 'needs_onboarding';
}

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'bootstrapping',
  accessToken: null,
  userMeta: null,
  pendingDeepLinkPath: null,
  sessionExpiredNotice: false,
  accountStandingNotice: null,
  bootstrapError: null,

  setAccessToken: (accessToken) => set({ accessToken }),
  setSession: ({ accessToken, userMeta }) =>
    set({
      accessToken,
      userMeta,
      status: statusForUser(userMeta),
      sessionExpiredNotice: false,
      accountStandingNotice: null,
      bootstrapError: null,
    }),
  setUserMeta: (userMeta) => set({ userMeta, status: statusForUser(userMeta) }),
  setStatus: (status) => set({ status }),
  setPendingDeepLinkPath: (path) => {
    if (path === null) {
      set({ pendingDeepLinkPath: null });
      return true;
    }
    const safePath = sanitizeDeepLinkPath(path);
    if (!safePath) {
      return false;
    }
    set({ pendingDeepLinkPath: safePath });
    return true;
  },
  setBootstrapError: (bootstrapError) => set({ bootstrapError }),
  dismissSessionExpiredNotice: () => set({ sessionExpiredNotice: false }),
  setAccountStandingNotice: (accountStandingNotice) => set({ accountStandingNotice }),
  resetSession: (options) =>
    set((state) => ({
      status: 'unauthenticated',
      accessToken: null,
      userMeta: null,
      bootstrapError: null,
      sessionExpiredNotice: options?.expired === true,
      accountStandingNotice: state.accountStandingNotice,
      // Keep a stashed deep link across expiry so the user lands there after signing back in.
      pendingDeepLinkPath: options?.expired === true ? state.pendingDeepLinkPath : null,
    })),
}));
