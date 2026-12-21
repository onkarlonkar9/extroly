import type { CommunityMemberRole, PuneZone } from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';
import type { ApiPage } from '../../../shared/api/types';
import type { ActivitySummary, CommunitySummary } from '../../../shared/models/activity';

export type CommunityDiscoveryScope =
  | 'my'
  | 'public'
  | 'private'
  | 'close_friends'
  | 'activity_groups'
  | 'invitations'
  | 'pending_requests';

export interface CommunityListParams {
  q?: string;
  categorySlug?: string;
  neighborhoodId?: string;
  mine: boolean;
  scope?: CommunityDiscoveryScope;
  limit?: number;
}

export interface CommunityAdminSummaryMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CommunityDetailDto extends CommunitySummary {
  rulesText: string;
  joinPolicy: 'OPEN' | 'APPROVAL_REQUIRED';
  category: {
    id: string;
    slug: string;
    name: string;
    iconName: string;
    colorToken: string;
  };
  neighborhood: { id: string; name: string } | null;
  isJoined: boolean;
  viewerRole: CommunityMemberRole | null;
  viewerRequestStatus?: string | null;
  pendingRequestsCount?: number;
  hasPendingInvite?: boolean;
  notifyNewActivities: boolean | null;
  adminSummary: {
    count: number;
    members: CommunityAdminSummaryMember[];
  };
}

export interface CommunityMemberDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  neighborhood: { id: string; name: string; zone: PuneZone } | null;
  role: CommunityMemberRole;
  joinedAt: string;
  isViewer: boolean;
}

export interface CommunityMembershipResult {
  joined?: boolean;
  removed?: boolean;
  memberCount: number;
}

export const communitiesApi = {
  list: (
    params: CommunityListParams,
    cursor: string | null,
    signal?: AbortSignal,
  ): Promise<ApiPage<CommunitySummary>> =>
    apiClient.getPage<CommunitySummary>('/communities', {
      query: { ...params, cursor, limit: params.limit ?? 20 },
      signal,
    }),

  detail: (communityId: string, signal?: AbortSignal): Promise<CommunityDetailDto> =>
    apiClient.get<CommunityDetailDto>(`/communities/${encodeURIComponent(communityId)}`, {
      signal,
    }),

  activities: (
    communityId: string,
    cursor: string | null,
    signal?: AbortSignal,
  ): Promise<ApiPage<ActivitySummary>> =>
    apiClient.getPage<ActivitySummary>(
      `/communities/${encodeURIComponent(communityId)}/activities`,
      { query: { cursor, limit: 20 }, signal },
    ),

  members: (
    communityId: string,
    cursor: string | null,
    signal?: AbortSignal,
  ): Promise<ApiPage<CommunityMemberDto>> =>
    apiClient.getPage<CommunityMemberDto>(
      `/communities/${encodeURIComponent(communityId)}/members`,
      { query: { cursor, limit: 20 }, signal },
    ),

  join: (communityId: string): Promise<CommunityMembershipResult> =>
    apiClient.post<CommunityMembershipResult>(
      `/communities/${encodeURIComponent(communityId)}/join`,
    ),

  leave: (communityId: string): Promise<CommunityMembershipResult> =>
    apiClient.delete<CommunityMembershipResult>(
      `/communities/${encodeURIComponent(communityId)}/leave`,
    ),
};
