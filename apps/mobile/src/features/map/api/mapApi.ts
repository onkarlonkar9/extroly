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

// Extended preview for Snapchat-style card
export interface ActivityPreview {
  id: string;
  title: string;
  categorySlug: string;
  categoryColor: string;
  categoryIcon: string;
  venueName: string;
  neighborhoodName: string;
  startTime: string;
  participantCount: number;
  maxParticipants: number;
  costLabel: string;
  joinMode: 'OPEN' | 'APPROVAL_REQUIRED';
  isUrgent: boolean;
  participantPreviews?: Array<{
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
    const result = await apiClient.get<MapPreview>(`/discovery/map/${activityId}/preview`, { signal });
    
    // Transform to ActivityPreview format
    return {
      id: result.id,
      title: result.title,
      categorySlug: result.category.slug,
      categoryColor: getCategoryColor(result.category.slug),
      categoryIcon: result.category.iconName,
      venueName: result.venueName,
      neighborhoodName: result.neighborhoodName,
      startTime: result.startTime,
      participantCount: result.joinedCount,
      maxParticipants: result.maxParticipants,
      costLabel: result.costLabel,
      joinMode: 'OPEN', // Default, would come from backend
      isUrgent: (result.maxParticipants - result.joinedCount) <= 2,
      participantPreviews: [], // Would come from backend
    };
  },
};

// Category color mapping
function getCategoryColor(slug: string): string {
  const colorMap: Record<string, string> = {
    'sports': '#1D4ED8',
    'food-dining': '#F59E0B',
    'arts-crafts': '#8B5CF6',
    'outdoor-adventure': '#10B981',
    'social-games': '#EC4899',
    'learning-skills': '#6366F1',
    'wellness': '#06B6D4',
    'community': '#8B5CF6',
    'nightlife-events': '#EC4899',
  };
  return colorMap[slug] || '#1D4ED8';
}
