import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileApi } from '../api/profileApi';
import type { PublicProfileDto } from '../api/profileApi';

export const profileQueryKeys = {
  me: ['profiles', 'me'] as const,
  public: (userId: string) => ['profiles', 'public', userId] as const,
  interests: ['interests', 'active'] as const,
  supportTickets: ['profiles', 'support-tickets'] as const,
};

export function usePublicProfileQuery(userId: string) {
  return useQuery<PublicProfileDto>({
    queryKey: profileQueryKeys.public(userId),
    queryFn: () => profileApi.public(userId),
    enabled: userId.length > 0,
    staleTime: 60_000,
  });
}

export function useOwnProfileQuery() {
  return useQuery({
    queryKey: profileQueryKeys.me,
    queryFn: profileApi.me,
    staleTime: 30_000,
    meta: { persist: true },
  });
}

export function useInterestsQuery() {
  return useQuery({
    queryKey: profileQueryKeys.interests,
    queryFn: profileApi.interests,
    staleTime: 60 * 60 * 1000,
  });
}

export function useUpdateOwnProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.updateMe,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileQueryKeys.me }),
  });
}

export function useUpdateProfilePreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.updatePreferences,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileQueryKeys.me }),
  });
}

export function useReplaceProfileInterestsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.replaceInterests,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileQueryKeys.me }),
  });
}

export function useSupportTicketsQuery(enabled = true) {
  return useQuery({
    queryKey: profileQueryKeys.supportTickets,
    queryFn: profileApi.supportTickets,
    enabled,
    staleTime: 15_000,
  });
}

export function useCreateSupportTicketMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.createSupportTicket,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileQueryKeys.supportTickets }),
  });
}
