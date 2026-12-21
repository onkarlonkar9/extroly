import type { AppIconName } from '../../shared/components/AppIcon';

/**
 * Mapbox Streets style with 3D buildings - Similar to Snapchat Map
 * Shows real roads, buildings, and detailed street-level information
 */
export const EXTROLY_MAP_STYLE = 'mapbox://styles/mapbox/streets-v12';

/** Alternative styles for different moods */
export const MAP_STYLES = {
  /** Snapchat-like style: Streets with 3D buildings */
  streets: 'mapbox://styles/mapbox/streets-v12',
  /** Light style: Clean and minimal */
  light: 'mapbox://styles/mapbox/light-v11',
  /** Outdoors style: Great for nature activities */
  outdoors: 'mapbox://styles/mapbox/outdoors-v12',
  /** Satellite streets: Hybrid of satellite imagery and streets */
  satelliteStreets: 'mapbox://styles/mapbox/satellite-streets-v12',
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

export interface MapStyleOption {
  key: MapStyleKey;
  label: string;
  subtitle: string;
  icon: AppIconName;
}

export const MAP_STYLE_OPTIONS: MapStyleOption[] = [
  { key: 'streets', label: 'City 3D', subtitle: 'Streets & landmarks', icon: 'map' },
  { key: 'light', label: 'Minimal', subtitle: 'Soft pastel blocks', icon: 'explore' },
  { key: 'outdoors', label: 'Outdoors', subtitle: 'Trails & elevation', icon: 'forest' },
  { key: 'satelliteStreets', label: 'Satellite', subtitle: 'Aerial + roads', icon: 'public' },
];

export const MAP_BRAND_COLORS = {
  canvas: '#F6FAFE',
  water: '#B4D4E1',
  cobalt: '#1D4ED8',
  deepCobalt: '#0037B0',
  white: '#FFFFFF',
  outline: '#C4C5D7',
  urgency: '#A73400',
  building: '#E8E9F0',
  buildingOutline: '#D1D2E0',
  road: '#FFFFFF',
  roadOutline: '#E5E6F0',
  park: '#D4E8D4',
  heatGlowCool: '#38BDF8',
  heatGlowWarm: '#F59E0B',
  heatGlowHot: '#EF4444',
  joinedEmerald: '#10B981',
} as const;

export interface CanonicalMapCategory {
  slug: string;
  label: string;
  icon: AppIconName;
  color: string;
}

/**
 * Canonical Pune activity categories matching `pune-seed-data.ts`
 */
export const CANONICAL_MAP_CATEGORIES: CanonicalMapCategory[] = [
  { slug: 'sports', label: 'Sports', icon: 'sports_tennis', color: '#1D4ED8' },
  { slug: 'cafes', label: 'Cafes', icon: 'local_cafe', color: '#D97706' },
  { slug: 'outdoors', label: 'Outdoors', icon: 'forest', color: '#059669' },
  { slug: 'wellness', label: 'Wellness', icon: 'self_improvement', color: '#0EA5A4' },
  { slug: 'board-games', label: 'Games', icon: 'casino', color: '#EC4899' },
  { slug: 'creative', label: 'Creative', icon: 'palette', color: '#8B5CF6' },
  { slug: 'books-film', label: 'Books', icon: 'menu_book', color: '#4F46E5' },
  { slug: 'tech-social', label: 'Tech', icon: 'bolt', color: '#0284C7' },
];

export const MAP_CATEGORY_COLORS: Record<string, string> = Object.fromEntries(
  CANONICAL_MAP_CATEGORIES.map((item) => [item.slug, item.color]),
);

const CATEGORY_MAP = new Map<string, CanonicalMapCategory>(
  CANONICAL_MAP_CATEGORIES.map((item) => [item.slug, item]),
);

export function resolveMapCategory(slug: string): CanonicalMapCategory {
  return (
    CATEGORY_MAP.get(slug) ?? {
      slug,
      label: 'Plan',
      icon: 'place',
      color: MAP_BRAND_COLORS.cobalt,
    }
  );
}

export function getMapCategoryColor(slug: string): string {
  return CATEGORY_MAP.get(slug)?.color ?? MAP_BRAND_COLORS.cobalt;
}

export const MAP_HEATMAP_STOPS = {
  color: [
    'interpolate',
    ['linear'],
    ['heatmap-density'],
    0,
    'rgba(29, 78, 216, 0)',
    0.2,
    'rgba(56, 189, 248, 0.34)',
    0.45,
    'rgba(52, 211, 153, 0.45)',
    0.7,
    'rgba(250, 204, 21, 0.62)',
    0.9,
    'rgba(249, 115, 22, 0.74)',
    1,
    'rgba(239, 68, 68, 0.85)',
  ],
} as const;

export const MAP_3D_BUILDING_COLOR = '#DFE4F2';

export const PUNE_MAP_BOUNDS = {
  ne: [74.5, 19] as [number, number],
  sw: [73, 18] as [number, number],
};

export const PUNE_MAP_CENTER: [number, number] = [73.8567, 18.5204];
