import type { ActivitySummary } from '../../../shared/models/activity';
import { apiClient } from '../../../shared/api/client';
import type { ExploreFilterValues } from '../../../shared/models/explore';

export type ExplorePage = {
  items: ActivitySummary[];
  cursor: string | null;
  hasMore: boolean;
};

export const exploreApi = {
  search: (
    filters: ExploreFilterValues,
    cursor: string | null,
    signal?: AbortSignal,
  ): Promise<ExplorePage> =>
    apiClient.getPage<ActivitySummary>('/discovery/explore', {
      query: {
        q: filters.q || undefined,
        categorySlug: filters.categorySlug,
        dateWindow: filters.dateWindow,
        fromDate: filters.dateWindow === 'custom' ? filters.fromDate : undefined,
        toDate: filters.dateWindow === 'custom' ? filters.toDate : undefined,
        radiusKm: filters.radiusKm,
        costType: filters.costType,
        vibe: filters.vibe.length > 0 ? filters.vibe : undefined,
        matchInterests: filters.matchInterests,
        sort: filters.sort,
        cursor: cursor ?? undefined,
        limit: 20,
      },
      signal,
    }),
};
