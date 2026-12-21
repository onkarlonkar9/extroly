import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from '@tanstack/react-query';
import type { OwnProfileDto } from '../../profile/api/profileApi';
import { profileQueryKeys } from '../../profile/hooks/useProfileQueries';
import { homeQueryKeys } from '../../home/hooks/useHomeFeed';
import type { HomeFeedDto } from '../../home/api/homeApi';
import { useToastStore } from '../../../shared/store/toastStore';
import { TOAST_MESSAGES } from '../../../shared/constants/toastMessages';
import { ApiClientError, type ApiPage } from '../../../shared/api/types';
import type { CommunitySummary } from '../../../shared/models/activity';
import {
  communitiesApi,
  type CommunityDetailDto,
  type CommunityListParams,
} from '../api/communitiesApi';

export const communityQueryKeys = {
  root: ['communities'] as const,
  directory: (params: CommunityListParams) => ['communities', 'directory', params] as const,
  directoryRoot: ['communities', 'directory'] as const,
  detailRoot: ['communities', 'detail'] as const,
  detail: (communityId: string) => ['communities', 'detail', communityId] as const,
  activities: (communityId: string) => ['communities', 'activities', communityId] as const,
  members: (communityId: string) => ['communities', 'members', communityId] as const,
};

type CommunityDirectoryData = InfiniteData<ApiPage<CommunitySummary>>;

interface MembershipToggleInput {
  community: CommunitySummary;
  targetJoined: boolean;
}

interface MembershipCacheSnapshot {
  directories: Array<[QueryKey, CommunityDirectoryData | undefined]>;
  details: Array<[QueryKey, CommunityDetailDto | undefined]>;
  homeFeeds: Array<[QueryKey, HomeFeedDto | undefined]>;
  profile: OwnProfileDto | undefined;
}

function updateDirectory(
  data: CommunityDirectoryData | undefined,
  community: CommunitySummary,
  targetJoined: boolean,
  memberCount?: number,
  mine = false,
): CommunityDirectoryData | undefined {
  if (!data) return data;
  let found = false;
  const pages = data.pages.map((page, pageIndex) => {
    let items = page.items.map((item) => {
      if (item.id !== community.id) return item;
      found = true;
      return {
        ...item,
        isJoined: targetJoined,
        memberCount: memberCount ?? Math.max(0, item.memberCount + (targetJoined ? 1 : -1)),
      };
    });
    if (mine && !targetJoined) items = items.filter((item) => item.id !== community.id);
    if (mine && targetJoined && pageIndex === 0 && !found) {
      items = [
        {
          ...community,
          isJoined: true,
          memberCount: memberCount ?? community.memberCount + 1,
        },
        ...items,
      ];
      found = true;
    }
    return { ...page, items };
  });
  return { ...data, pages };
}

function updateDetail(
  detail: CommunityDetailDto | undefined,
  community: CommunitySummary,
  targetJoined: boolean,
  memberCount?: number,
): CommunityDetailDto | undefined {
  if (!detail || detail.id !== community.id) return detail;
  return {
    ...detail,
    isJoined: targetJoined,
    viewerRole: targetJoined ? (detail.viewerRole ?? 'MEMBER') : null,
    notifyNewActivities: targetJoined ? (detail.notifyNewActivities ?? true) : null,
    memberCount: memberCount ?? Math.max(0, detail.memberCount + (targetJoined ? 1 : -1)),
  };
}

function updateHomeFeed(
  feed: HomeFeedDto | undefined,
  community: CommunitySummary,
  targetJoined: boolean,
  memberCount?: number,
): HomeFeedDto | undefined {
  if (!feed) return feed;
  return {
    ...feed,
    seedCommunities: feed.seedCommunities.map((item) =>
      item.id === community.id
        ? {
            ...item,
            isJoined: targetJoined,
            memberCount: memberCount ?? Math.max(0, item.memberCount + (targetJoined ? 1 : -1)),
          }
        : item,
    ),
  };
}

function updateProfileStats(
  profile: OwnProfileDto | undefined,
  community: CommunitySummary,
  targetJoined: boolean,
): OwnProfileDto | undefined {
  if (!profile || community.isJoined === targetJoined) return profile;
  return {
    ...profile,
    stats: {
      ...profile.stats,
      communitiesCount: Math.max(0, profile.stats.communitiesCount + (targetJoined ? 1 : -1)),
    },
  };
}

function membershipErrorMessage(error: unknown, targetJoined: boolean): string {
  if (error instanceof ApiClientError && error.code === 'SOLE_ADMIN') {
    return 'Assign another community admin before leaving.';
  }
  if (error instanceof ApiClientError && error.isNetworkError) {
    return 'You’re offline. Reconnect and try again.';
  }
  return targetJoined ? TOAST_MESSAGES.COMMUNITY_JOIN_ERROR : TOAST_MESSAGES.COMMUNITY_LEAVE_ERROR;
}

export function useCommunitiesQuery(params: CommunityListParams, enabled = true) {
  return useInfiniteQuery({
    queryKey: communityQueryKeys.directory(params),
    queryFn: ({ pageParam, signal }) => communitiesApi.list(params, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    enabled,
    staleTime: 30_000,
    meta: { persist: true },
  });
}

export function useCommunityDetailQuery(communityId: string) {
  return useQuery({
    queryKey: communityQueryKeys.detail(communityId),
    queryFn: ({ signal }) => communitiesApi.detail(communityId, signal),
    enabled: communityId.length > 0,
    staleTime: 30_000,
    meta: { persist: true },
  });
}

export function useCommunityActivitiesQuery(communityId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: communityQueryKeys.activities(communityId),
    queryFn: ({ pageParam, signal }) => communitiesApi.activities(communityId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    enabled: communityId.length > 0 && enabled,
    staleTime: 30_000,
    meta: { persist: true },
  });
}

export function useCommunityMembersQuery(communityId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: communityQueryKeys.members(communityId),
    queryFn: ({ pageParam, signal }) => communitiesApi.members(communityId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    enabled: communityId.length > 0 && enabled,
    staleTime: 15_000,
  });
}

export function useToggleCommunityMembershipMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ community, targetJoined }: MembershipToggleInput) =>
      targetJoined ? communitiesApi.join(community.id) : communitiesApi.leave(community.id),
    onMutate: async ({ community, targetJoined }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: communityQueryKeys.root }),
        queryClient.cancelQueries({ queryKey: homeQueryKeys.root }),
        queryClient.cancelQueries({ queryKey: profileQueryKeys.me }),
      ]);
      const snapshot: MembershipCacheSnapshot = {
        directories: queryClient.getQueriesData<CommunityDirectoryData>({
          queryKey: communityQueryKeys.directoryRoot,
        }),
        details: queryClient.getQueriesData<CommunityDetailDto>({
          queryKey: communityQueryKeys.detailRoot,
        }),
        homeFeeds: queryClient.getQueriesData<HomeFeedDto>({ queryKey: homeQueryKeys.root }),
        profile: queryClient.getQueryData<OwnProfileDto>(profileQueryKeys.me),
      };
      for (const [queryKey, data] of snapshot.directories) {
        const params = queryKey[2] as CommunityListParams | undefined;
        queryClient.setQueryData(
          queryKey,
          updateDirectory(data, community, targetJoined, undefined, params?.mine === true),
        );
      }
      for (const [queryKey, detail] of snapshot.details) {
        queryClient.setQueryData(queryKey, updateDetail(detail, community, targetJoined));
      }
      for (const [queryKey, feed] of snapshot.homeFeeds) {
        queryClient.setQueryData(queryKey, updateHomeFeed(feed, community, targetJoined));
      }
      queryClient.setQueryData(
        profileQueryKeys.me,
        updateProfileStats(snapshot.profile, community, targetJoined),
      );
      return snapshot;
    },
    onSuccess: (result, { community, targetJoined }) => {
      for (const [queryKey] of queryClient.getQueriesData<CommunityDirectoryData>({
        queryKey: communityQueryKeys.directoryRoot,
      })) {
        const params = queryKey[2] as CommunityListParams | undefined;
        queryClient.setQueryData<CommunityDirectoryData>(queryKey, (data) =>
          updateDirectory(data, community, targetJoined, result.memberCount, params?.mine === true),
        );
      }
      for (const [queryKey] of queryClient.getQueriesData<CommunityDetailDto>({
        queryKey: communityQueryKeys.detailRoot,
      })) {
        queryClient.setQueryData<CommunityDetailDto>(queryKey, (data) =>
          updateDetail(data, community, targetJoined, result.memberCount),
        );
      }
      for (const [queryKey] of queryClient.getQueriesData<HomeFeedDto>({
        queryKey: homeQueryKeys.root,
      })) {
        queryClient.setQueryData<HomeFeedDto>(queryKey, (feed) =>
          updateHomeFeed(feed, community, targetJoined, result.memberCount),
        );
      }
    },
    onError: (error, { targetJoined }, snapshot) => {
      snapshot?.directories.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
      snapshot?.details.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
      snapshot?.homeFeeds.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
      if (snapshot) queryClient.setQueryData(profileQueryKeys.me, snapshot.profile);
      useToastStore.getState().showToast({ message: membershipErrorMessage(error, targetJoined) });
    },
    onSettled: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: communityQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: profileQueryKeys.me }),
      ]),
  });
}
