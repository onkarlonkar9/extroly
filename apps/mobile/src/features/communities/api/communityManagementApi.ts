import type {
  ActivityGroupSummaryDto,
  AddCommunityMembersInput,
  CommunityInviteDto,
  CommunityJoinRequestDto,
  RespondInvitationInput,
  TransferCommunityOwnershipInput,
} from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';

export interface RedeemCommunityInviteResult {
  communityId: string;
  joined?: boolean;
  requested?: boolean;
  status: string;
}

export interface CommunityRequestsSummary {
  outgoing: CommunityJoinRequestDto[];
  incoming: CommunityJoinRequestDto[];
}

export const communityManagementApi = {
  activityGroups: (signal?: AbortSignal): Promise<ActivityGroupSummaryDto[]> =>
    apiClient.get<ActivityGroupSummaryDto[]>('/communities/activity-groups', { signal }),

  myInvitations: (signal?: AbortSignal): Promise<CommunityInviteDto[]> =>
    apiClient.get<CommunityInviteDto[]>('/communities/invitations/mine', { signal }),

  myRequests: (signal?: AbortSignal): Promise<CommunityRequestsSummary> =>
    apiClient.get<CommunityRequestsSummary>('/communities/requests/mine', { signal }),

  respondInvitation: (
    inviteId: string,
    input: RespondInvitationInput,
  ): Promise<{ id: string; communityId: string; status: string; joined: boolean }> =>
    apiClient.post(`/communities/invitations/${encodeURIComponent(inviteId)}/respond`, input),

  redeemInviteCode: (code: string): Promise<RedeemCommunityInviteResult> =>
    apiClient.post<RedeemCommunityInviteResult>(
      `/communities/invites/${encodeURIComponent(code)}/redeem`,
      {},
    ),

  addMembers: (
    communityId: string,
    input: AddCommunityMembersInput,
  ): Promise<{ addedUserIds: string[]; memberCount: number }> =>
    apiClient.post(`/communities/${encodeURIComponent(communityId)}/members`, input),

  removeMember: (
    communityId: string,
    userId: string,
  ): Promise<{ removed: boolean; memberCount: number }> =>
    apiClient.delete(
      `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(userId)}`,
    ),

  transferOwnership: (
    communityId: string,
    input: TransferCommunityOwnershipInput,
  ): Promise<{ transferred: boolean; newOwnerUserId: string }> =>
    apiClient.post(`/communities/${encodeURIComponent(communityId)}/transfer-ownership`, input),

  archiveOrDelete: (
    communityId: string,
    mode: 'archive' | 'delete',
  ): Promise<{ archived?: boolean; deleted?: boolean }> =>
    apiClient.delete(
      `/communities/${encodeURIComponent(communityId)}?mode=${encodeURIComponent(mode)}`,
    ),
};
