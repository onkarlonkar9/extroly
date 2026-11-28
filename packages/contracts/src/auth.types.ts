import type { UserRole, UserStatus } from './enums.js';

/**
 * Response payloads for `/api/v1/auth/*` (BACKEND_SCHEMA_API §11.1), shared so the mobile
 * client and the API cannot drift.
 */

/** Expo Router destinations the client should open after authenticating. */
export const AUTH_NEXT_ROUTES = {
  ONBOARDING: '/(onboarding)/about-you',
  HOME: '/(tabs)',
} as const;
export type AuthNextRoute = (typeof AUTH_NEXT_ROUTES)[keyof typeof AUTH_NEXT_ROUTES];

export const OTP_TTL_SEC = 600;
export const OTP_RESEND_COOLDOWN_SEC = 60;
export const OTP_MAX_ATTEMPTS = 5;

/** `GET /auth/me`, also embedded as `user` in session responses. Never includes DOB. */
export interface AuthMe {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  neighborhoodId: string | null;
  lifetimeJoinsCount: number;
}

export interface RegisterResponse {
  userId: string;
  /** e.g. `pr***@example.in` */
  emailMasked: string;
  verificationRequired: true;
  resendCooldownSec: number;
}

export interface TokenPairResponse {
  /** Short-lived JWT; keep in memory only. */
  accessToken: string;
  /** Opaque rotating token; store only in expo-secure-store. */
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

/** `POST /auth/verify-otp` and `POST /auth/login`. */
export interface AuthSessionResponse extends TokenPairResponse {
  user: AuthMe;
  onboardingCompleted: boolean;
  nextRoute: AuthNextRoute;
}

export interface OtpSentResponse {
  sent: true;
  cooldownSec: number;
}

export interface ForgotPasswordResponse {
  message: string;
  cooldownSec: number;
}
