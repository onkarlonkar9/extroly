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
} as const;

export const MAP_CATEGORY_COLORS: Record<string, string> = {
  sports: '#1D4ED8',
  'food-dining': '#F59E0B',
  'arts-crafts': '#8B5CF6',
  'outdoor-adventure': '#10B981',
  'social-games': '#EC4899',
  'learning-skills': '#6366F1',
  wellness: '#06B6D4',
  community: '#8B5CF6',
  'nightlife-events': '#EC4899',
} as const;

export function getMapCategoryColor(slug: string): string {
  return MAP_CATEGORY_COLORS[slug] ?? MAP_BRAND_COLORS.cobalt;
}

export const PUNE_MAP_BOUNDS = {
  ne: [74.5, 19] as [number, number],
  sw: [73, 18] as [number, number],
};

export const PUNE_MAP_CENTER: [number, number] = [73.8567, 18.5204];
