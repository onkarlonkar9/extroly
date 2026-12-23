import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  activitiesApi,
  type CreateActivityRequest,
  type JoinActivityInput,
} from '../api/activitiesApi';
import type { MyActivitiesTab } from '../api/activitiesApi';
import type { UpdateActivityInput, HostCancellationReason, UpdateActivityVisibilityInput } from '@extroly/contracts';
import { phase23Api } from '../../social/api/phase23Api';
import { usePushPermissionPromptStore } from '../../notifications/store/pushPermissionPromptStore';

export const activityQueryKeys = {
  root: ['activities'] as const,
  detail: (activityId: string) => ['activities', activityId] as const,
  participants: (
    activityId: string,
    limit?: number,
    offset?: number,
  ) => ['activities', activityId, 'participants', limit ?? 20, offset ?? 0] as const,
};

export function useActivityDetailQuery(activityId: string) {
  return useQuery({
    queryKey: activityQueryKeys.detail(activityId),
    queryFn: ({ signal }) => activitiesApi.detail(activityId, signal),
    enabled: activityId.length > 0,
    staleTime: 30_000,
  });
}

export function useHostableCommunitiesQuery() {
  return useQuery({
    queryKey: ['activities', 'hostable-communities'],
    queryFn: ({ signal }) => activitiesApi.hostableCommunities(signal),
    staleTime: 60_000,
  });
}

export function useMyActivitiesQuery(tab: MyActivitiesTab) {
  return useInfiniteQuery({
    queryKey: ['activities', 'me', tab],
    queryFn: ({ pageParam, signal }) => activitiesApi.mine(tab, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 30_000,
    meta: { persist: true },
  });
}

export function useActivityParticipantsQuery(
  activityId: string,
  enabled: boolean,
  { limit = 20, offset = 0 }: { limit?: number; offset?: number } = {},
) {
  return useQuery({
    queryKey: activityQueryKeys.participants(activityId, limit, offset),
    queryFn: ({ signal }) =>
      activitiesApi.participants(activityId, { limit, offset }, signal),
    enabled: activityId.length > 0 && enabled,
    staleTime: 30_000,
  });
}

export function useConnectionSuggestionsQuery(activityId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...activityQueryKeys.detail(activityId), 'connection-suggestions'],
    queryFn: ({ signal: _signal }) => activitiesApi.connectionSuggestions(activityId),
    enabled: activityId.length > 0 && enabled,
    staleTime: 60_000,
  });
}

function invalidateActivitySurfaces(
  queryClient: ReturnType<typeof useQueryClient>,
  activityId: string,
): Promise<unknown[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['home', 'feed'] }),
    queryClient.invalidateQueries({ queryKey: ['explore'] }),
    queryClient.invalidateQueries({ queryKey: ['discovery'] }),
    queryClient.invalidateQueries({ queryKey: ['saved'] }),
    queryClient.invalidateQueries({ queryKey: activityQueryKeys.detail(activityId) }),
    queryClient.invalidateQueries({ queryKey: activityQueryKeys.participants(activityId) }),
    queryClient.invalidateQueries({ queryKey: activityQueryKeys.root }),
    queryClient.invalidateQueries({ queryKey: ['activities', 'me'] }),
    queryClient.invalidateQueries({ queryKey: ['profiles', 'me'] }),
    queryClient.invalidateQueries({ queryKey: ['chat', 'threads'] }),
    queryClient.invalidateQueries({ queryKey: ['inbox'] }),
  ]);
}

export function useUpdateActivityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateActivityInput) => activitiesApi.update(activityId, input),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useUpdateActivityVisibilityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateActivityVisibilityInput) =>
      phase23Api.updateVisibility(activityId, input),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useCancelActivityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: HostCancellationReason; note?: string }) =>
      activitiesApi.cancel(activityId, input),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useJoinActivityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: JoinActivityInput) => activitiesApi.join(activityId, input),
    onSuccess: async (result) => {
      await invalidateActivitySurfaces(queryClient, activityId);
      if (result.outcome === 'JOINED') {
        usePushPermissionPromptStore.getState().showOnceAfterFirstSuccess();
      }
    },
  });
}

export function useWithdrawActivityRequestMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => activitiesApi.withdrawRequest(activityId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useLeaveActivityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => activitiesApi.leave(activityId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useJoinWaitlistMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => phase23Api.joinWaitlist(activityId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useLeaveWaitlistMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => phase23Api.leaveWaitlist(activityId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useSubmitActivityFeedbackMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof activitiesApi.submitFeedback>[1]) =>
      activitiesApi.submitFeedback(activityId, input),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useApproveActivityRequestMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => activitiesApi.approveRequest(activityId, requestId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useRejectActivityRequestMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => activitiesApi.rejectRequest(activityId, requestId),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useRemoveActivityParticipantMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      userId: string;
      reason: 'DISRUPTIVE' | 'UNRESPONSIVE' | 'DUPLICATE' | 'OTHER';
    }) => activitiesApi.removeParticipant(activityId, input.userId, input.reason),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function useCompleteActivityMutation(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attendance: Array<{ userId: string; status: 'ATTENDED' | 'NO_SHOW' }>) =>
      activitiesApi.complete(activityId, attendance),
    onSuccess: () => invalidateActivitySurfaces(queryClient, activityId),
  });
}

export function usePublishActivityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: CreateActivityRequest;
      idempotencyKey: string;
    }) => activitiesApi.create(input, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['home', 'feed'] }),
        queryClient.invalidateQueries({ queryKey: ['explore'] }),
        queryClient.invalidateQueries({ queryKey: ['activities', 'me'] }),
        queryClient.invalidateQueries({ queryKey: activityQueryKeys.root }),
      ]);
      usePushPermissionPromptStore.getState().showOnceAfterFirstSuccess();
    },
  });
}
