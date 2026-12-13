import type { ActivityVibeTag } from '@extroly/contracts';

export type ExploreDateWindow = 'any' | 'today' | 'tonight' | 'tomorrow' | 'weekend' | 'custom';
export type ExploreRadiusKm = '2' | '5' | '10' | '15' | '20' | 'city';
export type ExploreCostType = 'all' | 'free' | 'shared';
export type ExploreSort =
  | 'recommended'
  | 'soonest'
  | 'nearest'
  | 'filling_fast'
  | 'newest'
  | 'popular';
export type ExploreViewMode = 'list' | 'map';

export interface ExploreMapCamera {
  center: [number, number];
  zoom: number;
}

export interface ExploreFilterValues {
  q: string;
  categorySlug: string | undefined;
  dateWindow: ExploreDateWindow;
  fromDate: string | undefined;
  toDate: string | undefined;
  radiusKm: ExploreRadiusKm;
  costType: ExploreCostType;
  vibe: ActivityVibeTag[];
  matchInterests: boolean;
  sort: ExploreSort;
}

export const DEFAULT_EXPLORE_FILTERS: ExploreFilterValues = {
  q: '',
  categorySlug: undefined,
  dateWindow: 'any',
  fromDate: undefined,
  toDate: undefined,
  radiusKm: 'city',
  costType: 'all',
  vibe: [],
  matchInterests: false,
  sort: 'recommended',
};
