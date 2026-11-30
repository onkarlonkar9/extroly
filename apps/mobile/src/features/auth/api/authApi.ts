import type {
  AuthSessionResponse,
  ClientPlatform,
  ForgotPasswordResponse,
  OtpPurpose,
  OtpSentResponse,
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
  }) => apiClient.post<RegisterResponse>('/auth/register', input, { auth: false }),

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

  neighborhoods: () =>
    apiClient.get<NeighborhoodDto[]>('/locations/neighborhoods', {
      auth: false,
      query: { city: 'pune' },
    }),
};
