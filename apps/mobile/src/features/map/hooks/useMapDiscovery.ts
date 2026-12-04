import { useQuery } from '@tanstack/react-query';
import type { MapFilterValues, MapViewport } from '../api/mapApi';
import { mapApi } from '../api/mapApi';

export const mapQueryKeys = {
  map: (viewport: MapViewport | null, filters: MapFilterValues) =>
    ['discovery', 'map', viewport, filters] as const,
  spontaneous: (viewport: MapViewport | null) =>
    ['discovery', 'map-spontaneous', viewport] as const,
  preview: (activityId: string | null) => ['discovery', 'map-preview', activityId] as const,
};

export function useMapDiscovery(
  viewport: MapViewport | null,
  filters: MapFilterValues,
  enabled: boolean,
) {
  return useQuery({
    queryKey: mapQueryKeys.map(viewport, filters),
    queryFn: ({ signal }) => {
      if (!viewport) throw new Error('A map viewport is required to search activities.');
      return mapApi.search(viewport, filters, signal);
    },
    enabled: enabled && viewport !== null,
    staleTime: 20_000,
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useMapSpontaneous(viewport: MapViewport | null, enabled: boolean) {
  return useQuery({
    queryKey: mapQueryKeys.spontaneous(viewport),
    queryFn: ({ signal }) => {
      if (!viewport) throw new Error('A map viewport is required to search spontaneous users.');
      return mapApi.searchSpontaneous(viewport, signal);
    },
    enabled: enabled && viewport !== null,
    staleTime: 15_000,
    gcTime: 3 * 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000, // Auto-refresh every 30 seconds
  });
}

export function useMapPreview(activityId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: mapQueryKeys.preview(activityId),
    queryFn: ({ signal }) => {
      if (!activityId) throw new Error('An activity id is required to load its map preview.');
      return mapApi.preview(activityId, signal);
    },
    enabled: enabled && activityId !== null,
    staleTime: 30_000,
    gcTime: 2 * 60_000,
    refetchOnWindowFocus: false,
  });
}
