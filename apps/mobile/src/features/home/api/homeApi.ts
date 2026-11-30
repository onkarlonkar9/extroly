import { apiClient } from '../../../shared/api/client';
import type {
  ActivityCategorySummary,
  ActivitySummary,
  CommunitySummary,
} from '../../../shared/models/activity';

export interface HomeFeedDto {
  categories: ActivityCategorySummary[];
  todayPlans: ActivitySummary[];
  recommendedPlans: ActivitySummary[];
  nearbyPlans: ActivitySummary[];
  trendingPlans: ActivitySummary[];
  seedCommunities: CommunitySummary[];
  unreadNotificationsCount: number;
}

export const homeApi = {
  feed: (neighborhoodId?: string) =>
    apiClient.get<HomeFeedDto>('/discovery/home', {
      query: { neighborhoodId },
    }),
};
