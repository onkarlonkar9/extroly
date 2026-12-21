import type { ExploreFilterValues } from '../../../shared/models/explore';
import { apiClient } from '../../../shared/api/client';
import { getMapCategoryColor } from '../mapboxStyle';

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
  joinRule?: 'OPEN' | 'APPROVAL_REQUIRED' | string;
  isPaidExperience?: boolean;
  costType?: string;
  costAmountInr?: number | null;
  costLabel: string;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  status: 'PUBLISHED' | 'FULL';
  viewerStatus?: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  pinBadge: string;
  isUrgent: boolean;
}

export interface MapServerCluster {
  clusterId: string;
  centerLat: number;
  centerLng: number;
  count: number;
  categoryMix?: string[];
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
  joinRule?: 'OPEN' | 'APPROVAL_REQUIRED' | string;
  isPaidExperience?: boolean;
  costAmountInr?: number | null;
  costLabel: string;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft?: number;
  hostFirstName: string;
  roundedDistanceKm: number | null;
  coverUrl: string;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  isSaved: boolean;
  conversationId?: string | null;
  participantPreviews?: Array<{
    userId: string;
    displayName: string;
    photoUrl: string | null;
  }>;
}

// Extended preview for Snapchat-style card
export interface ActivityPreview {
  id: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  venueName: string;
  neighborhoodName: string;
  startTime: string;
  participantCount: number;
  maxParticipants: number;
  spotsLeft: number;
  costLabel: string;
  isPaidExperience: boolean;
  costAmountInr: number | null;
  joinMode: 'OPEN' | 'APPROVAL_REQUIRED';
  isUrgent: boolean;
  hostFirstName: string;
  roundedDistanceKm: number | null;
  coverUrl: string;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  isSaved: boolean;
  conversationId: string | null;
  participantPreviews: Array<{
    userId: string;
    displayName: string;
    photoUrl: string | null;
  }>;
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
      query: { ...viewport} as Record<string, number>,
      signal,
    }),
  preview: async (activityId: string, signal?: AbortSignal): Promise<ActivityPreview> => {
    const result = await apiClient.get<MapPreview>(`/discovery/map/${activityId}/preview`, {
      signal,
    });
    const spotsLeft =
      typeof result.spotsLeft === 'number'
        ? result.spotsLeft
        : Math.max(0, result.maxParticipants - result.joinedCount);

    return {
      id: result.id,
      title: result.title,
      categorySlug: result.category.slug,
      categoryName: result.category.name,
      categoryColor: getMapCategoryColor(result.category.slug),
      categoryIcon: result.category.iconName,
      venueName: result.venueName,
      neighborhoodName: result.neighborhoodName,
      startTime: result.startTime,
      participantCount: result.joinedCount,
      maxParticipants: result.maxParticipants,
      spotsLeft,
      costLabel: result.costLabel,
      isPaidExperience: Boolean(result.isPaidExperience),
      costAmountInr: result.costAmountInr ?? null,
      joinMode: result.joinRule === 'APPROVAL_REQUIRED' ? 'APPROVAL_REQUIRED' : 'OPEN',
      isUrgent: spotsLeft <= 2,
      hostFirstName: result.hostFirstName,
      roundedDistanceKm: result.roundedDistanceKm,
      coverUrl: result.coverUrl,
      viewerStatus: result.viewerStatus,
      isSaved: result.isSaved,
      conversationId: result.conversationId ?? null,
      participantPreviews: result.participantPreviews ?? [],
    };
  },
};
