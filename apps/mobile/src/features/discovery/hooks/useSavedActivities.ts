import { useInfiniteQuery } from '@tanstack/react-query';
import { savedActivitiesApi } from '../api/savedApi';

export const savedActivitiesQueryKeys = {
  root: ['saved'] as const,
  list: ['saved', 'list'] as const,
};

export function useSavedActivitiesQuery() {
  return useInfiniteQuery({
    queryKey: savedActivitiesQueryKeys.list,
    queryFn: ({ pageParam, signal }) => savedActivitiesApi.list(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 30_000,
    meta: { persist: true },
  });
}
