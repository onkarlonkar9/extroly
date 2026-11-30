import { useInfiniteQuery } from '@tanstack/react-query';
import { safetyApi } from '../api/safetyApi';

export const safetyQueryKeys = {
  root: ['safety'] as const,
  reports: ['safety', 'reports', 'me'] as const,
  blocks: ['safety', 'blocks'] as const,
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
