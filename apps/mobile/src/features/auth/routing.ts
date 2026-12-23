import type { AuthStatus } from './store/authStore';

export const AUTH_ROUTES = {
  WELCOME: '/(auth)/welcome',
  VERIFY_OTP: '/(auth)/verify-otp',
  ONBOARDING: '/(onboarding)/about-you',
  HOME: '/(tabs)',
} as const;

/** Route shapes notification and external app links may resume after auth. */
export const DEEP_LINK_ALLOWLIST =
  /^\/(activities|chat|communities|connections|inbox|notifications|people|safety|spontaneous|invite|invites|experiences|bookings|collections|host|verification|saved)(\/|\?|$)/;

const SAFE_ID = '[A-Za-z0-9_-]+';
const SAFE_DEEP_LINK_PATHS = [
  /^\/activities\/?$/,
  new RegExp(`^/activities/${SAFE_ID}$`),
  new RegExp(`^/activities/${SAFE_ID}/(directions|recap|check-in|review)$`),
  new RegExp(`^/activities/${SAFE_ID}/participants(?:\\?tab=requests)?$`),
  new RegExp(`^/chat/${SAFE_ID}$`),
  /^\/inbox\/?$/,
  /^\/communities\/?$/,
  new RegExp(`^/communities/${SAFE_ID}$`),
  /^\/connections\/?$/,
  /^\/connections\?tab=received$/,
  /^\/notifications\/?$/,
  new RegExp(`^/notifications/reminder/${SAFE_ID}$`),
  new RegExp(`^/people/${SAFE_ID}$`),
  /^\/people\/search\/?$/,
  /^\/safety\/?$/,
  /^\/spontaneous\/?$/,
  /^\/spontaneous\/quick-plan\/?$/,
  /^\/invites\/?$/,
  new RegExp(`^/invites/${SAFE_ID}$`),
  new RegExp(`^/invite/${SAFE_ID}$`),
  /^\/experiences\/?$/,
  /^\/bookings\/?$/,
  new RegExp(`^/bookings/${SAFE_ID}$`),
  /^\/collections\/?$/,
  /^\/host\/dashboard\/?$/,
  /^\/verification\/?$/,
  /^\/saved\/?$/,
];

const MAX_DEEP_LINK_LENGTH = 200;

/**
 * Return `path` if it is an in-app route we allow resuming, otherwise `null`.
 * Rejects schemes, protocol-relative URLs, traversal, arbitrary query strings, and unknown routes.
 */
export function sanitizeDeepLinkPath(path: unknown): string | null {
  if (typeof path !== 'string' || path.length === 0 || path.length > MAX_DEEP_LINK_LENGTH) {
    return null;
  }
  if (path.includes('..') || path.includes('//') || path.includes('\\') || path.includes(':')) {
    return null;
  }
  if (
    !DEEP_LINK_ALLOWLIST.test(path) ||
    !SAFE_DEEP_LINK_PATHS.some((pattern) => pattern.test(path))
  ) {
    return null;
  }
  return path;
}

export interface AuthRedirectInput {
  status: AuthStatus;
  /** Expo Router segments, e.g. `['(auth)', 'sign-in']` or `['activities', '[id]']`. */
  segments: readonly string[];
  /** Concrete pathname, e.g. `/activities/abc`. */
  pathname: string;
  pendingDeepLinkPath: string | null;
}

export interface AuthRedirectDecision {
  /** Route to `router.replace` to, or `null` to stay. */
  redirectTo: string | null;
  /** Deep link to stash before redirecting away from it. */
  stashPath: string | null;
  /** The stashed deep link has been resumed (or is already open) and should be cleared. */
  clearPending: boolean;
}

const STAY: AuthRedirectDecision = { redirectTo: null, stashPath: null, clearPending: false };

function redirectAway(to: string, pathname: string): AuthRedirectDecision {
  return { redirectTo: to, stashPath: sanitizeDeepLinkPath(pathname), clearPending: false };
}

/**
 * Pure root-gate decision (APP_FLOW §2.2): Splash -> Unauth / OTP / Onboarding / Home, with
 * deep-link stash and resume. Deterministic so the gate cannot loop.
 */
export function resolveAuthRedirect(input: AuthRedirectInput): AuthRedirectDecision {
  const { status, segments, pathname, pendingDeepLinkPath } = input;
  const group = segments[0];
  const inAuthGroup = group === '(auth)';
  const inOnboardingGroup = group === '(onboarding)';

  switch (status) {
    case 'bootstrapping':
      return STAY;
    case 'unauthenticated':
      return inAuthGroup || /^\/invite\/[A-Za-z0-9_-]+$/.test(pathname)
        ? STAY
        : redirectAway(AUTH_ROUTES.WELCOME, pathname);
    case 'needs_verification':
      return inAuthGroup && segments[1] === 'verify-otp'
        ? STAY
        : redirectAway(AUTH_ROUTES.VERIFY_OTP, pathname);
    case 'needs_onboarding':
      return inOnboardingGroup ? STAY : redirectAway(AUTH_ROUTES.ONBOARDING, pathname);
    case 'authenticated': {
      const resumePath = sanitizeDeepLinkPath(pendingDeepLinkPath);
      if (resumePath) {
        // Clear the stash only once we have arrived; clearing it while the replace is still
        // in flight would let the next render send the user to Home instead.
        return resumePath === pathname
          ? { redirectTo: null, stashPath: null, clearPending: true }
          : { redirectTo: resumePath, stashPath: null, clearPending: false };
      }
      const clearPending = pendingDeepLinkPath !== null;
      if (inAuthGroup || inOnboardingGroup) {
        return { redirectTo: AUTH_ROUTES.HOME, stashPath: null, clearPending };
      }
      return { ...STAY, clearPending };
    }
  }
}
