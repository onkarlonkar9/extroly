import { useMutation, useQuery } from '@tanstack/react-query';
import type { OtpPurpose } from '@extroly/contracts';
import { authApi } from '../api/authApi';

export function useRegisterMutation() {
  return useMutation({ mutationFn: authApi.register });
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
