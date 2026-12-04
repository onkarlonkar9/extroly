import type { ExploreFilterValues } from '../../../shared/models/explore';
import { apiClient } from '../../../shared/api/client';

export interface MapViewport {
  north: number;
  south: number;
  east: number;
  west: number;
  zoom: number;
}

export interface MapPin {
  activityId: string;
  title: string;
  categorySlug: string;
  categoryIcon: string;
  neighborhoodName: string;
  venueName: string;
  venueLat: number;
  venueLng: number;
  startTime: string;
  costLabel: string;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  status: 'PUBLISHED' | 'FULL';
  pinBadge: string;
  isUrgent: boolean;
}

export interface MapServerCluster {
  clusterId: string;
  centerLat: number;
  centerLng: number;
  count: number;
  expansionBounds: { west: number; south: number; east: number; north: number };
}

export type MapDiscoveryResult =
  | { mode: 'PINS'; totalInBounds: number; items: MapPin[] }
  | { mode: 'CLUSTERS'; totalInBounds: number; items: MapServerCluster[] };

export interface MapSpontaneousUser {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  neighborhoodId: string;
  neighborhoodName: string;
  lat: number;
  lng: number;
  status: string;
  moodTag: string;
  durationMinutes: number;
  note: string | null;
  expiresAt: string;
}

export interface MapPreview {
  id: string;
  title: string;
  category: { slug: string; name: string; iconName: string };
  venueName: string;
  neighborhoodName: string;
  startTime: string;
  costLabel: string;
  joinedCount: number;
  maxParticipants: number;
  hostFirstName: string;
  roundedDistanceKm: number | null;
  coverUrl: string;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  isSaved: boolean;
}

export type MapFilterValues = Pick<
  ExploreFilterValues,
  | 'q'
  | 'categorySlug'
  | 'dateWindow'
  | 'fromDate'
  | 'toDate'
  | 'costType'
  | 'vibe'
  | 'matchInterests'
>;

export const mapApi = {
  search: (viewport: MapViewport, filters: MapFilterValues, signal?: AbortSignal) =>
    apiClient.get<MapDiscoveryResult>('/discovery/map', {
      query: {
        ...viewport,
        q: filters.q || undefined,
        categorySlug: filters.categorySlug,
        dateWindow: filters.dateWindow,
        fromDate: filters.dateWindow === 'custom' ? filters.fromDate : undefined,
        toDate: filters.dateWindow === 'custom' ? filters.toDate : undefined,
        costType: filters.costType,
        vibe: filters.vibe.length > 0 ? filters.vibe : undefined,
        matchInterests: filters.matchInterests,
        joinRule: 'all',
      },
      signal,
    }),
  searchSpontaneous: (viewport: MapViewport, signal?: AbortSignal) =>
    apiClient.get<{ items: MapSpontaneousUser[] }>('/discovery/map/spontaneous', {
      query: { ...viewport } as Record<string, number>,
      signal,
    }),
  preview: (activityId: string, signal?: AbortSignal) =>
    apiClient.get<MapPreview>(`/discovery/map/${activityId}/preview`, { signal }),
};
