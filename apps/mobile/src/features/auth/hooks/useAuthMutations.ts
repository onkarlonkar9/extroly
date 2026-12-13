import { useMutation, useQuery } from '@tanstack/react-query';
import type { OtpPurpose } from '@extroly/contracts';
import { authApi } from '../api/authApi';

export function useRegisterMutation() {
  return useMutation({ mutationFn: authApi.register });
}

export function useRecordConsentMutation() {
  return useMutation({ mutationFn: authApi.recordConsent });
}

export function useVerifyOtpMutation() {
  return useMutation({ mutationFn: authApi.verifyOtp });
}

export function useResendOtpMutation() {
  return useMutation({
    mutationFn: ({ email, purpose }: { email: string; purpose: OtpPurpose }) =>
      authApi.resendOtp(email, purpose),
  });
}

export function useLoginMutation() {
  return useMutation({ mutationFn: authApi.login });
}

export function useGoogleOAuthMutation() {
  return useMutation({ mutationFn: authApi.oauthGoogle });
}

export function useActiveSessionsQuery(enabled = true) {
  return useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.sessions,
    enabled,
    staleTime: 15_000,
  });
}

export function useRevokeSessionMutation() {
  return useMutation({ mutationFn: authApi.revokeSession });
}

export function useForgotPasswordMutation() {
  return useMutation({ mutationFn: authApi.forgotPassword });
}

export function useResetPasswordMutation() {
  return useMutation({ mutationFn: authApi.resetPassword });
}

export function useNeighborhoodsQuery() {
  return useQuery({
    queryKey: ['locations', 'neighborhoods', 'pune'],
    queryFn: authApi.neighborhoods,
    staleTime: 60 * 60 * 1000,
  });
}
