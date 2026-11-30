import { apiClient } from '../../../shared/api/client';
import type { ActivitySummary } from '../../../shared/models/activity';

export interface SavedActivitySummary extends ActivitySummary {
  isFeedbackEligible: boolean;
  savedAt: string;
}

export interface SavedActivitiesPage {
  items: SavedActivitySummary[];
  cursor: string | null;
  hasMore: boolean;
}

export const savedActivitiesApi = {
  list: (cursor?: string | null, signal?: AbortSignal) =>
    apiClient.getPage<SavedActivitySummary>('/saved', {
      query: { cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  save: (activityId: string) => apiClient.post<{ saved: true }>(`/saved/${activityId}`, {}),
  remove: (activityId: string) => apiClient.delete<{ saved: false }>(`/saved/${activityId}`),
};
