import { useQuery } from '@tanstack/react-query';
import { homeApi } from '../api/homeApi';

export const homeQueryKeys = {
  root: ['home', 'feed'] as const,
  feed: (neighborhoodId?: string, radiusKm?: number) =>
    [
      'home',
      'feed',
      neighborhoodId ?? 'profile-neighborhood',
      radiusKm ?? 'profile-radius',
    ] as const,
};

export function useHomeFeed(neighborhoodId?: string, radiusKm?: number, enabled = true) {
  return useQuery({
    queryKey: homeQueryKeys.feed(neighborhoodId, radiusKm),
    queryFn: () => homeApi.feed(neighborhoodId),
    staleTime: 60_000,
    enabled,
    meta: { persist: true },
  });
}
