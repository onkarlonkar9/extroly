/** Mapbox's low-noise light vector style, paired with EXTROLY's Ice Blue canvas and markers. */
export const EXTROLY_MAP_STYLE = 'mapbox://styles/mapbox/light-v11';

export const MAP_BRAND_COLORS = {
  canvas: '#F6FAFE',
  water: '#E0E1F4',
  cobalt: '#1D4ED8',
  deepCobalt: '#0037B0',
  white: '#FFFFFF',
  outline: '#C4C5D7',
  urgency: '#A73400',
} as const;

export const PUNE_MAP_BOUNDS = {
  ne: [74.5, 19] as [number, number],
  sw: [73, 18] as [number, number],
};

export const PUNE_MAP_CENTER: [number, number] = [73.8567, 18.5204];
