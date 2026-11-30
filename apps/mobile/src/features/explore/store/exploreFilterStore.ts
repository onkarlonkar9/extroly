import { create } from 'zustand';
import {
  DEFAULT_EXPLORE_FILTERS,
  type ExploreFilterValues,
  type ExploreMapCamera,
  type ExploreViewMode,
} from '../../../shared/models/explore';

export interface ExploreFilterState extends ExploreFilterValues {
  viewMode: ExploreViewMode;
  mapCamera: ExploreMapCamera | null;
  selectedMapActivityId: string | null;
  setFilter: <K extends keyof ExploreFilterValues>(key: K, value: ExploreFilterValues[K]) => void;
  applyFilters: (filters: ExploreFilterValues) => void;
  setViewMode: (viewMode: ExploreViewMode) => void;
  setMapCamera: (camera: ExploreMapCamera) => void;
  setSelectedMapActivityId: (activityId: string | null) => void;
  resetFilters: () => void;
}

export const useExploreFilterStore = create<ExploreFilterState>()((set) => ({
  ...DEFAULT_EXPLORE_FILTERS,
  viewMode: 'list',
  mapCamera: null,
  selectedMapActivityId: null,
  setFilter: (key, value) => set({ [key]: value } as Pick<ExploreFilterState, typeof key>),
  applyFilters: (filters) => set({ ...filters, vibe: [...filters.vibe] }),
  setViewMode: (viewMode) => set({ viewMode }),
  setMapCamera: (mapCamera) => set({ mapCamera }),
  setSelectedMapActivityId: (selectedMapActivityId) => set({ selectedMapActivityId }),
  resetFilters: () =>
    set((state) => ({
      ...DEFAULT_EXPLORE_FILTERS,
      viewMode: state.viewMode,
      mapCamera: state.mapCamera,
      selectedMapActivityId: state.selectedMapActivityId,
    })),
}));
