import type {
  AddCommunityMembersInput,
  RespondInvitationInput,
  TransferCommunityOwnershipInput,
} from '@extroly/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileQueryKeys } from '../../profile/hooks/useProfileQueries';
import { communityManagementApi } from '../api/communityManagementApi';
import { communityQueryKeys } from './useCommunities';

export const communityManagementQueryKeys = {
  activityGroups: ['communities', 'activity-groups'] as const,
  myInvitations: ['communities', 'invitations', 'mine'] as const,
  myRequests: ['communities', 'requests', 'mine'] as const,
};

export function useActivityGroupsQuery(enabled = true) {
  return useQuery({
    queryKey: communityManagementQueryKeys.activityGroups,
    queryFn: ({ signal }) => communityManagementApi.activityGroups(signal),
    enabled,
    staleTime: 20_000,
  });
}

export function useMyCommunityInvitesQuery(enabled = true) {
  return useQuery({
    queryKey: communityManagementQueryKeys.myInvitations,
    queryFn: ({ signal }) => communityManagementApi.myInvitations(signal),
    enabled,
    staleTime: 20_000,
  });
}

export function useMyCommunityRequestsQuery(enabled = true) {
  return useQuery({
    queryKey: communityManagementQueryKeys.myRequests,
    queryFn: ({ signal }) => communityManagementApi.myRequests(signal),
    enabled,
    staleTime: 20_000,
  });
}

export function useRespondCommunityInviteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ inviteId, input }: { inviteId: string; input: RespondInvitationInput }) =>
      communityManagementApi.respondInvitation(inviteId, input),
    onSuccess: async (_res, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityManagementQueryKeys.myInvitations }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
        qc.invalidateQueries({ queryKey: profileQueryKeys.me }),
      ]);
      void vars;
    },
  });
}

export function useRedeemCommunityInviteCodeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => communityManagementApi.redeemInviteCode(code),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
        qc.invalidateQueries({ queryKey: communityManagementQueryKeys.myRequests }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
        qc.invalidateQueries({ queryKey: profileQueryKeys.me }),
      ]);
    },
  });
}

export function useAddCommunityMembersMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddCommunityMembersInput) =>
      communityManagementApi.addMembers(communityId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityQueryKeys.detail(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.members(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
      ]);
    },
  });
}

export function useRemoveCommunityMemberMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => communityManagementApi.removeMember(communityId, userId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityQueryKeys.detail(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.members(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
      ]);
    },
  });
}

export function useTransferCommunityOwnershipMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TransferCommunityOwnershipInput) =>
      communityManagementApi.transferOwnership(communityId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityQueryKeys.detail(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.members(communityId) }),
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
      ]);
    },
  });
}

export function useArchiveOrDeleteCommunityMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mode: 'archive' | 'delete') =>
      communityManagementApi.archiveOrDelete(communityId, mode),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: communityQueryKeys.root }),
        qc.invalidateQueries({ queryKey: ['communities'] }),
        qc.invalidateQueries({ queryKey: ['inbox'] }),
        qc.invalidateQueries({ queryKey: profileQueryKeys.me }),
      ]);
    },
  });
}
