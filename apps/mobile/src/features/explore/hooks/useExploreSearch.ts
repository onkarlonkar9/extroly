import { useInfiniteQuery } from '@tanstack/react-query';
import { exploreApi } from '../api/exploreApi';
import type { ExploreFilterValues } from '../../../shared/models/explore';

export const exploreQueryKeys = {
  root: ['explore'] as const,
  search: (filters: ExploreFilterValues) => ['explore', 'search', filters] as const,
};

export function useExploreSearch(filters: ExploreFilterValues) {
  return useInfiniteQuery({
    queryKey: exploreQueryKeys.search(filters),
    queryFn: ({ pageParam, signal }) => exploreApi.search(filters, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 45_000,
    meta: { persist: true },
  });
}
