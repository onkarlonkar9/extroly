import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { activitiesApi } from '../api/activitiesApi';

export const activityInvitationQueryKeys = {
  mine: ['activities', 'invitations', 'mine'] as const,
  host: (activityId: string) => ['activities', activityId, 'invitations'] as const,
};

export function useMyActivityInvitationsQuery(enabled = true) {
  return useQuery({
    queryKey: activityInvitationQueryKeys.mine,
    queryFn: ({ signal }) => activitiesApi.myInvitations(signal),
    enabled,
    staleTime: 20_000,
  });
}

export function useHostActivityInvitationsQuery(activityId: string, enabled = true) {
  return useQuery({
    queryKey: activityInvitationQueryKeys.host(activityId),
    queryFn: ({ signal }) => activitiesApi.hostInvitations(activityId, signal),
    enabled: Boolean(activityId) && enabled,
    staleTime: 15_000,
  });
}

export function useRespondActivityInvitationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      invitationId,
      decision,
    }: {
      invitationId: string;
      decision: 'ACCEPTED' | 'DECLINED';
    }) => activitiesApi.respondInvitation(invitationId, decision),
    onSuccess: async (res) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: activityInvitationQueryKeys.mine }),
        qc.invalidateQueries({ queryKey: ['activities', res.activityId] }),
        qc.invalidateQueries({ queryKey: ['activities'] }),
        qc.invalidateQueries({ queryKey: ['communities', 'activity-groups'] }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
      ]);
    },
  });
}

export function useInviteOrAddActivityMembersMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { userIds: string[]; mode: 'INVITE' | 'ADD_DIRECTLY'; message?: string }) =>
      activitiesApi.inviteOrAddMembers(activityId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: activityInvitationQueryKeys.host(activityId) }),
        qc.invalidateQueries({ queryKey: ['activities', activityId] }),
        qc.invalidateQueries({ queryKey: ['communities', 'activity-groups'] }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
      ]);
    },
  });
}

export function useCreateActivityInviteLinkMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      accessMode: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
      maxUses?: number;
      expiresInHours?: number;
    }) => activitiesApi.createInviteLink(activityId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: activityInvitationQueryKeys.host(activityId) });
    },
  });
}

export function useRevokeActivityInviteLinkMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => activitiesApi.revokeInviteLink(activityId, inviteId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: activityInvitationQueryKeys.host(activityId) });
    },
  });
}
