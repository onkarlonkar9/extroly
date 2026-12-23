import type {
  AuthSessionResponse,
  ClientPlatform,
  ForgotPasswordResponse,
  LegalConsentDto,
  OtpPurpose,
  OtpSentResponse,
  RecordLegalConsentInput,
  RegisterResponse,
} from '@extroly/contracts';
import { Platform } from 'react-native';
import { apiClient } from '../../../shared/api/client';

export interface NeighborhoodDto {
  id: string;
  name: string;
  zone: string;
  centroidLat: number;
  centroidLng: number;
}

export interface ActiveSessionDto {
  id: string;
  platform: ClientPlatform;
  deviceName: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

function getClientPlatform(): ClientPlatform {
  if (Platform.OS === 'ios') return 'IOS';
  if (Platform.OS === 'android') return 'ANDROID';
  if (Platform.OS === 'web') return 'WEB_ADMIN';
  return 'UNKNOWN';
}

export const authApi = {
  register: (input: {
    fullName: string;
    email: string;
    password: string;
    dob: string;
    neighborhoodId: string;
    acceptedTerms: true;
    safetyGuidelinesAccepted?: boolean;
    weeklyDigestOptIn?: boolean;
  }) => apiClient.post<RegisterResponse>('/auth/register', input, { auth: false }),

  recordConsent: (input: RecordLegalConsentInput) =>
    apiClient.post<LegalConsentDto>('/auth/consent', input),

  verifyOtp: (input: { email: string; otp: string }) =>
    apiClient.post<AuthSessionResponse>(
      '/auth/verify-otp',
      { ...input, platform: getClientPlatform(), deviceName: 'EXTROLY mobile app' },
      { auth: false },
    ),

  resendOtp: (email: string, purpose: OtpPurpose) =>
    apiClient.post<OtpSentResponse>('/auth/resend-otp', { email, purpose }, { auth: false }),

  login: (input: { email: string; password: string }) =>
    apiClient.post<AuthSessionResponse>(
      '/auth/login',
      { ...input, platform: getClientPlatform(), deviceName: 'EXTROLY mobile app' },
      { auth: false },
    ),

  forgotPassword: (email: string) =>
    apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', { email }, { auth: false }),

  resetPassword: (input: { email: string; otp: string; newPassword: string }) =>
    apiClient.post<{ passwordUpdated: true }>('/auth/reset-password', input, { auth: false }),

  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    apiClient.post<{ updated: true }>('/auth/change-password', input),

  oauthGoogle: (input: {
    idToken?: string;
    email?: string;
    fullName?: string;
    deviceName?: string;
    dob?: string;
    acceptedTerms?: true;
    safetyGuidelinesAccepted?: true;
    weeklyDigestOptIn?: boolean;
  }) =>
    apiClient.post<AuthSessionResponse>(
      '/auth/oauth/google',
      { ...input, platform: getClientPlatform(), deviceName: input.deviceName ?? 'EXTROLY mobile app' },
      { auth: false },
    ),

  sessions: () => apiClient.get<ActiveSessionDto[]>('/auth/sessions'),

  revokeSession: (sessionId: string) =>
    apiClient.delete<{ revoked: boolean }>(`/auth/sessions/${sessionId}`),

  neighborhoods: () =>
    apiClient.get<NeighborhoodDto[]>('/locations/neighborhoods', {
      auth: false,
      query: { city: 'pune' },
    }),
};
