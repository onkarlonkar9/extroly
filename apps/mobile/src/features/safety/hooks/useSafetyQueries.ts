import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { safetyApi } from '../api/safetyApi';

export const safetyQueryKeys = {
  root: ['safety'] as const,
  reports: ['safety', 'reports', 'me'] as const,
  blocks: ['safety', 'blocks'] as const,
  checkIn: (activityId: string) => ['safety', 'check-ins', activityId] as const,
};

export function useSafetyReportsQuery() {
  return useInfiniteQuery({
    queryKey: safetyQueryKeys.reports,
    queryFn: ({ pageParam, signal }) => safetyApi.reports(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 15_000,
  });
}

export function useBlockedUsersQuery() {
  return useInfiniteQuery({
    queryKey: safetyQueryKeys.blocks,
    queryFn: ({ pageParam, signal }) => safetyApi.blocks(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 15_000,
  });
}

export function usePendingSafetyCheckInQuery(activityId: string, enabled: boolean) {
  return useQuery({
    queryKey: safetyQueryKeys.checkIn(activityId),
    queryFn: ({ signal: _signal }) => safetyApi.getPendingSafetyCheckIn(activityId),
    enabled: activityId.length > 0 && enabled,
    staleTime: 30_000,
  });
}
