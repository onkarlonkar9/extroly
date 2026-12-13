import type { ImageSource } from 'expo-image';
import { lightColors } from '../theme/tokens';

export type CategoryIllustrationSlug =
  | 'wellness'
  | 'cafes'
  | 'sports'
  | 'outdoors'
  | 'board-games'
  | 'creative'
  | 'books-film'
  | 'tech-social'
  | 'sound-bath';

export type IllustrationKey =
  | 'welcome_activity_first'
  | 'welcome_local_circle'
  | 'welcome_safe_public'
  | 'hero_home_pune'
  | 'hero_explore_pune'
  | 'hero_communities'
  | 'hero_profile_sky'
  | 'pune_map_canvas'
  | 'cover_wellness'
  | 'cover_cafes'
  | 'cover_sports'
  | 'cover_outdoors'
  | 'cover_board_games'
  | 'cover_creative'
  | 'cover_books_film'
  | 'cover_tech_social'
  | 'cover_sound_bath'
  | 'empty_search'
  | 'empty_inbox'
  | 'empty_saved_plans'
  | 'empty_offline';

export interface EditorialShapeCircle {
  kind: 'circle';
  cx: number;
  cy: number;
  r: number;
  fill: string;
  opacity?: number;
}

export interface EditorialShapeRect {
  kind: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
  fill: string;
  opacity?: number;
}

export interface EditorialShapePath {
  kind: 'path';
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

export type EditorialShape = EditorialShapeCircle | EditorialShapeRect | EditorialShapePath;

export interface EditorialIllustrationSpec {
  key: IllustrationKey;
  assetFile: string;
  title: string;
  accessibilityLabel: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  backgroundFill: string;
  rasterAsset?: number | ImageSource;
  shapes: EditorialShape[];
}

const C = lightColors;

/* eslint-disable @typescript-eslint/no-require-imports */
const WELCOME_ACTIVITY_FIRST_ART =
  require('../../../assets/illustrations/welcome-activity-first.webp') as number;
const WELCOME_LOCAL_CIRCLE_ART =
  require('../../../assets/illustrations/welcome-local-circle.webp') as number;
const WELCOME_SAFE_PUBLIC_ART =
  require('../../../assets/illustrations/welcome-safe-public.webp') as number;
const HOME_HERO_ART = require('../../../assets/illustrations/hero-home-pune.webp') as number;
const EXPLORE_HERO_ART = require('../../../assets/illustrations/hero-explore-pune.webp') as number;
const COMMUNITIES_HERO_ART = require('../../../assets/illustrations/hero-communities.webp') as number;
const PROFILE_SKY_ART = require('../../../assets/illustrations/hero-profile-sky.webp') as number;
const PUNE_MAP_ART = require('../../../assets/illustrations/pune-map-canvas.webp') as number;
const COVER_WELLNESS_ART = require('../../../assets/illustrations/cover-wellness.webp') as number;
const COVER_CAFES_ART = require('../../../assets/illustrations/cover-cafes.webp') as number;
const COVER_SPORTS_ART = require('../../../assets/illustrations/cover-sports.webp') as number;
const COVER_OUTDOORS_ART = require('../../../assets/illustrations/cover-outdoors.webp') as number;
const COVER_BOARD_GAMES_ART =
  require('../../../assets/illustrations/cover-board-games.webp') as number;
const COVER_CREATIVE_ART = require('../../../assets/illustrations/cover-creative.webp') as number;
const COVER_BOOKS_FILM_ART = require('../../../assets/illustrations/cover-books-film.webp') as number;
const COVER_TECH_SOCIAL_ART =
  require('../../../assets/illustrations/cover-tech-social.webp') as number;
const COVER_SOUND_BATH_ART = require('../../../assets/illustrations/cover-sound-bath.webp') as number;
const EMPTY_SEARCH_ART = require('../../../assets/illustrations/empty-search.webp') as number;
const EMPTY_INBOX_ART = require('../../../assets/illustrations/empty-inbox.webp') as number;
const EMPTY_SAVED_PLANS_ART =
  require('../../../assets/illustrations/empty-saved-plans.webp') as number;
const EMPTY_OFFLINE_ART = require('../../../assets/illustrations/empty-offline.webp') as number;
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * Local Pune flat-editorial raster & multi-layer vector artworks replacing all 12 external Stitch URLs.
 * Zero external image dependencies — instant load across iOS, Android, Web, and Jest.
 */
export const EDITORIAL_ILLUSTRATIONS: Record<IllustrationKey, EditorialIllustrationSpec> = {
  welcome_activity_first: {
    key: 'welcome_activity_first',
    assetFile: 'welcome-activity-first.webp',
    title: 'Pune Morning Activity Plans',
    accessibilityLabel: 'Illustration of a sunlit Pune park table with coffee, sketchbook, and friends',
    viewBoxWidth: 360,
    viewBoxHeight: 220,
    backgroundFill: '#EAF3FC',
    rasterAsset: WELCOME_ACTIVITY_FIRST_ART,
    shapes: [
      { kind: 'circle', cx: 295, cy: 48, r: 34, fill: C.secondaryContainer, opacity: 0.75 },
      { kind: 'path', d: 'M0 165 Q90 120 190 155 T360 140 V220 H0 Z', fill: '#D4E9DF' },
      { kind: 'rect', x: 56, y: 48, width: 248, height: 132, rx: 22, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 112, cy: 112, r: 30, fill: C.primaryContainer },
      { kind: 'path', d: 'M98 112 L108 122 L128 100', stroke: C.onPrimary, strokeWidth: 4.5 },
      { kind: 'rect', x: 158, y: 84, width: 120, height: 14, rx: 7, fill: C.onSurface },
      { kind: 'rect', x: 158, y: 108, width: 88, height: 10, rx: 5, fill: C.secondary },
      { kind: 'rect', x: 158, y: 128, width: 64, height: 10, rx: 5, fill: C.tertiaryContainer },
    ],
  },
  welcome_local_circle: {
    key: 'welcome_local_circle',
    assetFile: 'welcome-local-circle.webp',
    title: 'Small Real-World Pune Circles',
    accessibilityLabel: 'Illustration of Pune community circles chatting and sketching together',
    viewBoxWidth: 360,
    viewBoxHeight: 220,
    backgroundFill: '#ECF5FB',
    rasterAsset: WELCOME_LOCAL_CIRCLE_ART,
    shapes: [
      { kind: 'circle', cx: 180, cy: 110, r: 82, fill: C.secondaryContainer, opacity: 0.45 },
      { kind: 'path', d: 'M122 108 Q180 54 238 108 Q180 162 122 108', stroke: C.surfaceContainerLowest, strokeWidth: 5 },
      { kind: 'circle', cx: 122, cy: 108, r: 30, fill: C.primary },
      { kind: 'circle', cx: 238, cy: 108, r: 30, fill: C.secondary },
      { kind: 'circle', cx: 180, cy: 58, r: 26, fill: C.primaryContainer },
      { kind: 'circle', cx: 180, cy: 162, r: 26, fill: C.tertiaryContainer },
      { kind: 'circle', cx: 180, cy: 110, r: 14, fill: C.surfaceContainerLowest },
    ],
  },
  welcome_safe_public: {
    key: 'welcome_safe_public',
    assetFile: 'welcome-safe-public.webp',
    title: 'Public Venues & Privacy Control',
    accessibilityLabel: 'Illustration of verified Pune trails and public park safety shield',
    viewBoxWidth: 360,
    viewBoxHeight: 220,
    backgroundFill: '#EAF4FA',
    rasterAsset: WELCOME_SAFE_PUBLIC_ART,
    shapes: [
      { kind: 'circle', cx: 180, cy: 110, r: 78, fill: C.surfaceVariant },
      { kind: 'path', d: 'M180 38 L244 62 V112 C244 152 216 178 180 190 C144 178 116 152 116 112 V62 Z', fill: C.secondary },
      { kind: 'path', d: 'M154 114 L172 132 L208 94', stroke: C.surfaceContainerLowest, strokeWidth: 9 },
      { kind: 'circle', cx: 274, cy: 160, r: 18, fill: C.secondaryContainer },
    ],
  },
  hero_home_pune: {
    key: 'hero_home_pune',
    assetFile: 'hero-home-pune.webp',
    title: 'Pune Neighborhoods & Parks',
    accessibilityLabel: 'Editorial banner of Pune trees, hills, and neighborhood cafes',
    viewBoxWidth: 390,
    viewBoxHeight: 256,
    backgroundFill: '#1B5E6F',
    rasterAsset: HOME_HERO_ART,
    shapes: [
      { kind: 'circle', cx: 325, cy: 52, r: 46, fill: C.secondaryContainer, opacity: 0.45 },
      { kind: 'path', d: 'M0 176 Q105 118 205 162 T390 144 V256 H0 Z', fill: '#005166' },
      { kind: 'circle', cx: 92, cy: 148, r: 38, fill: C.secondaryContainer, opacity: 0.65 },
      { kind: 'circle', cx: 140, cy: 158, r: 28, fill: C.primaryContainer, opacity: 0.72 },
      { kind: 'rect', x: 244, y: 126, width: 72, height: 74, rx: 14, fill: C.tertiaryContainer, opacity: 0.85 },
    ],
  },
  hero_explore_pune: {
    key: 'hero_explore_pune',
    assetFile: 'hero-explore-pune.webp',
    title: 'Explore Pune Civic Trails',
    accessibilityLabel: 'Sunlit editorial scene of Pune hills, cyclists, joggers, and cafe readers',
    viewBoxWidth: 390,
    viewBoxHeight: 192,
    backgroundFill: '#00677F',
    rasterAsset: EXPLORE_HERO_ART,
    shapes: [
      { kind: 'path', d: 'M0 124 Q120 76 240 116 T390 96 V192 H0 Z', fill: '#1D4ED8', opacity: 0.6 },
      { kind: 'circle', cx: 310, cy: 48, r: 34, fill: C.secondaryContainer, opacity: 0.55 },
      { kind: 'path', d: 'M0 156 L390 142 V192 H0 Z', fill: '#0F4C5C' },
    ],
  },
  hero_communities: {
    key: 'hero_communities',
    assetFile: 'hero-communities.webp',
    title: 'Pune Curated Communities',
    accessibilityLabel: 'Editorial header depicting overlapping Pune interest circles',
    viewBoxWidth: 390,
    viewBoxHeight: 208,
    backgroundFill: '#1D4ED8',
    rasterAsset: COMMUNITIES_HERO_ART,
    shapes: [
      { kind: 'circle', cx: 74, cy: 52, r: 62, fill: C.primary, opacity: 0.65 },
      { kind: 'circle', cx: 320, cy: 126, r: 64, fill: C.secondary, opacity: 0.78 },
      { kind: 'circle', cx: 245, cy: 58, r: 24, fill: C.secondaryContainer, opacity: 0.85 },
    ],
  },
  hero_profile_sky: {
    key: 'hero_profile_sky',
    assetFile: 'hero-profile-sky.webp',
    title: 'Member Profile Sky Canvas',
    accessibilityLabel: 'Sahyadri hills and Pune morning sky editorial banner',
    viewBoxWidth: 390,
    viewBoxHeight: 160,
    backgroundFill: C.secondary,
    rasterAsset: PROFILE_SKY_ART,
    shapes: [
      { kind: 'circle', cx: 330, cy: 38, r: 48, fill: C.secondaryContainer, opacity: 0.42 },
      { kind: 'path', d: 'M0 112 C110 82 250 142 390 100 V160 H0 Z', fill: C.primaryContainer, opacity: 0.6 },
    ],
  },
  pune_map_canvas: {
    key: 'pune_map_canvas',
    assetFile: 'pune-map-canvas.webp',
    title: 'Pune Illustrated Map',
    accessibilityLabel: 'Clean stylized map of Pune neighborhoods and Mula-Mutha river',
    viewBoxWidth: 390,
    viewBoxHeight: 520,
    backgroundFill: '#F3F7FB',
    rasterAsset: PUNE_MAP_ART,
    shapes: [
      { kind: 'rect', x: 30, y: 60, width: 120, height: 90, rx: 12, fill: '#E3F5EA' },
      { kind: 'rect', x: 210, y: 240, width: 140, height: 110, rx: 14, fill: '#E3F5EA' },
      { kind: 'path', d: 'M0 180 Q130 280 230 220 T390 270', stroke: '#8EE0FD', strokeWidth: 28 },
      { kind: 'path', d: 'M90 0 L150 520 M260 0 L220 520 M0 350 L390 320', stroke: '#DFE6EE', strokeWidth: 10 },
    ],
  },
  cover_wellness: {
    key: 'cover_wellness',
    assetFile: 'cover-wellness.webp',
    title: 'Wellness & Yoga',
    accessibilityLabel: 'Sunrise calm breathwork park illustration under banyan trees',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#DDF3FA',
    rasterAsset: COVER_WELLNESS_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 64, r: 38, fill: '#FCE7B2' },
      { kind: 'circle', cx: 80, cy: 64, r: 22, fill: '#F59E0B', opacity: 0.75 },
      { kind: 'path', d: 'M0 110 Q42 86 80 104 Q118 86 160 110 V160 H0 Z', fill: '#88C9A1' },
      { kind: 'path', d: 'M0 124 Q80 102 160 124 V160 H0 Z', fill: C.secondary },
      { kind: 'circle', cx: 32, cy: 40, r: 26, fill: '#0F766E', opacity: 0.35 },
      { kind: 'circle', cx: 132, cy: 44, r: 24, fill: '#0F766E', opacity: 0.32 },
      { kind: 'rect', x: 46, y: 126, width: 68, height: 14, rx: 7, fill: C.primaryContainer },
      { kind: 'circle', cx: 80, cy: 100, r: 9, fill: C.surfaceContainerLowest },
      { kind: 'path', d: 'M62 126 Q80 106 98 126 Z', fill: C.surfaceContainerLowest },
    ],
  },
  cover_cafes: {
    key: 'cover_cafes',
    assetFile: 'cover-cafes.webp',
    title: 'Cafes & Food',
    accessibilityLabel: 'Filter coffee tumbler and botanical watercolor sketchbook in Pune cafe',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#FFF2E3',
    rasterAsset: COVER_CAFES_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 84, r: 48, fill: '#FAD4B8' },
      { kind: 'rect', x: 42, y: 82, width: 52, height: 42, rx: 12, fill: '#A73400' },
      { kind: 'rect', x: 96, y: 66, width: 34, height: 50, rx: 6, fill: C.surfaceContainerLowest },
      { kind: 'path', d: 'M58 58 Q64 42 70 58 M76 58 Q82 42 88 58', stroke: C.tertiary, strokeWidth: 4 },
    ],
  },
  cover_sports: {
    key: 'cover_sports',
    assetFile: 'cover-sports.webp',
    title: 'Sports & Fitness',
    accessibilityLabel: 'Badminton doubles court, rackets, and shuttlecock artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#E6EEFF',
    rasterAsset: COVER_SPORTS_ART,
    shapes: [
      { kind: 'rect', x: 12, y: 20, width: 136, height: 120, rx: 14, fill: '#D99B66', opacity: 0.35 },
      { kind: 'path', d: 'M24 30 H136 V130 H24 Z M24 80 H136 M80 30 V130', stroke: C.surfaceContainerLowest, strokeWidth: 3 },
      { kind: 'path', d: 'M18 80 H142', stroke: C.primary, strokeWidth: 4 },
      { kind: 'circle', cx: 58, cy: 62, r: 22, fill: C.primaryContainer, opacity: 0.88 },
      { kind: 'circle', cx: 58, cy: 62, r: 15, fill: '#E6EEFF' },
      { kind: 'path', d: 'M72 78 L98 114', stroke: C.primary, strokeWidth: 5 },
      { kind: 'circle', cx: 114, cy: 52, r: 10, fill: C.surfaceContainerLowest },
      { kind: 'path', d: 'M106 42 L122 36 L124 54 Z', fill: C.secondaryContainer },
    ],
  },
  cover_outdoors: {
    key: 'cover_outdoors',
    assetFile: 'cover-outdoors.webp',
    title: 'Outdoors & Treks',
    accessibilityLabel: 'Pashan Lake morning birding walk and Sahyadri hill trail artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#DDF2F4',
    rasterAsset: COVER_OUTDOORS_ART,
    shapes: [
      { kind: 'circle', cx: 120, cy: 38, r: 16, fill: '#FDBA74' },
      { kind: 'path', d: 'M0 108 L54 44 L104 108 Z', fill: '#00677F' },
      { kind: 'path', d: 'M52 108 L104 54 L160 108 Z', fill: C.primaryContainer, opacity: 0.88 },
      { kind: 'rect', x: 0, y: 106, width: 160, height: 54, fill: C.secondaryContainer },
      { kind: 'path', d: 'M20 126 Q55 118 90 126 T150 124', stroke: C.surfaceContainerLowest, strokeWidth: 3 },
      { kind: 'path', d: 'M36 46 Q46 38 56 46 M62 34 Q70 28 78 34', stroke: C.onSurfaceVariant, strokeWidth: 2.5 },
      { kind: 'circle', cx: 34, cy: 96, r: 14, fill: '#15803D', opacity: 0.7 },
    ],
  },
  cover_board_games: {
    key: 'cover_board_games',
    assetFile: 'cover-board-games.webp',
    title: 'Board Games',
    accessibilityLabel: 'Tabletop strategy tiles, wooden dice, and board games artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#EAEBFB',
    rasterAsset: COVER_BOARD_GAMES_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 80, r: 58, fill: '#D8DCFA' },
      { kind: 'rect', x: 30, y: 34, width: 58, height: 58, rx: 14, fill: C.primary },
      { kind: 'rect', x: 72, y: 68, width: 58, height: 58, rx: 14, fill: C.secondary },
      { kind: 'rect', x: 84, y: 28, width: 32, height: 32, rx: 8, fill: C.tertiaryContainer },
      { kind: 'circle', cx: 46, cy: 50, r: 4.5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 70, cy: 74, r: 4.5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 88, cy: 86, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 112, cy: 110, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 100, cy: 98, r: 5, fill: C.surfaceContainerLowest },
    ],
  },
  cover_creative: {
    key: 'cover_creative',
    assetFile: 'cover-creative.webp',
    title: 'Art & Creative',
    accessibilityLabel: 'Sketching studio palette, watercolor swatches, and brushes artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#FDEEE9',
    rasterAsset: COVER_CREATIVE_ART,
    shapes: [
      { kind: 'circle', cx: 78, cy: 84, r: 50, fill: '#F9D6C9' },
      { kind: 'circle', cx: 64, cy: 76, r: 22, fill: C.tertiaryContainer, opacity: 0.9 },
      { kind: 'circle', cx: 100, cy: 90, r: 20, fill: C.primaryContainer, opacity: 0.88 },
      { kind: 'circle', cx: 84, cy: 54, r: 15, fill: C.secondaryContainer },
      { kind: 'path', d: 'M36 126 L124 38', stroke: C.onSurface, strokeWidth: 5 },
      { kind: 'circle', cx: 126, cy: 36, r: 7, fill: C.secondary },
    ],
  },
  cover_books_film: {
    key: 'cover_books_film',
    assetFile: 'cover-books-film.webp',
    title: 'Books & Films',
    accessibilityLabel: 'Indie book club and film circle stacked books artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#EEF4FA',
    rasterAsset: COVER_BOOKS_FILM_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 80, r: 54, fill: '#DDE8F6' },
      { kind: 'rect', x: 32, y: 40, width: 32, height: 82, rx: 6, fill: C.primary },
      { kind: 'rect', x: 68, y: 32, width: 28, height: 90, rx: 6, fill: C.secondary },
      { kind: 'rect', x: 100, y: 48, width: 30, height: 74, rx: 6, fill: C.tertiaryContainer },
      { kind: 'rect', x: 40, y: 54, width: 16, height: 5, rx: 2.5, fill: C.surfaceContainerLowest },
      { kind: 'rect', x: 74, y: 48, width: 16, height: 5, rx: 2.5, fill: C.secondaryContainer },
      { kind: 'circle', cx: 115, cy: 70, r: 7, fill: C.surfaceContainerLowest },
    ],
  },
  cover_tech_social: {
    key: 'cover_tech_social',
    assetFile: 'cover-tech-social.webp',
    title: 'Tech & Startups',
    accessibilityLabel: 'Pune product builders co-working desk and meetup artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#EBF0FF',
    rasterAsset: COVER_TECH_SOCIAL_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 80, r: 56, fill: '#D8E2FF' },
      { kind: 'rect', x: 28, y: 40, width: 104, height: 68, rx: 14, fill: C.primaryContainer },
      { kind: 'rect', x: 38, y: 50, width: 84, height: 48, rx: 8, fill: '#0F172A' },
      { kind: 'rect', x: 48, y: 60, width: 36, height: 7, rx: 3.5, fill: C.secondaryContainer },
      { kind: 'rect', x: 48, y: 74, width: 58, height: 7, rx: 3.5, fill: C.surfaceContainerLowest },
      { kind: 'rect', x: 56, y: 114, width: 48, height: 9, rx: 4.5, fill: C.primary },
    ],
  },
  cover_sound_bath: {
    key: 'cover_sound_bath',
    assetFile: 'cover-sound-bath.webp',
    title: 'Sound Bath & Breathwork',
    accessibilityLabel: 'Serene garden meditation singing bowls morning artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#E0F2FE',
    rasterAsset: COVER_SOUND_BATH_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 72, r: 52, fill: C.secondaryContainer, opacity: 0.7 },
      { kind: 'circle', cx: 80, cy: 72, r: 32, fill: C.secondary, opacity: 0.3 },
      { kind: 'rect', x: 44, y: 84, width: 72, height: 30, rx: 14, fill: C.tertiaryContainer },
    ],
  },
  empty_search: {
    key: 'empty_search',
    assetFile: 'empty-search.webp',
    title: 'No Matching Plans Yet',
    accessibilityLabel: 'Empty search results spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    rasterAsset: EMPTY_SEARCH_ART,
    shapes: [
      { kind: 'circle', cx: 74, cy: 56, r: 34, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 74, cy: 56, r: 24, fill: C.secondaryContainer, opacity: 0.7 },
      { kind: 'path', d: 'M98 78 L118 98', stroke: C.primary, strokeWidth: 8 },
      { kind: 'circle', cx: 124, cy: 36, r: 8, fill: C.surfaceVariant },
    ],
  },
  empty_inbox: {
    key: 'empty_inbox',
    assetFile: 'empty-inbox.webp',
    title: 'No Conversations Yet',
    accessibilityLabel: 'Empty inbox spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    rasterAsset: EMPTY_INBOX_ART,
    shapes: [
      { kind: 'rect', x: 34, y: 26, width: 92, height: 56, rx: 18, fill: C.primaryContainer },
      { kind: 'path', d: 'M52 82 L44 96 L68 82 Z', fill: C.primaryContainer },
      { kind: 'circle', cx: 62, cy: 54, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 80, cy: 54, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 98, cy: 54, r: 5, fill: C.secondaryContainer },
    ],
  },
  empty_saved_plans: {
    key: 'empty_saved_plans',
    assetFile: 'empty-saved-plans.webp',
    title: 'No Saved Plans Yet',
    accessibilityLabel: 'Empty saved activities spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    rasterAsset: EMPTY_SAVED_PLANS_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 60, r: 38, fill: C.surfaceVariant },
      { kind: 'path', d: 'M60 32 H100 V92 L80 78 L60 92 Z', fill: C.secondary },
      { kind: 'circle', cx: 80, cy: 56, r: 8, fill: C.surfaceContainerLowest },
    ],
  },
  empty_offline: {
    key: 'empty_offline',
    assetFile: 'empty-offline.webp',
    title: 'Offline Cached Mode',
    accessibilityLabel: 'Offline network state spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.warningContainer,
    rasterAsset: EMPTY_OFFLINE_ART,
    shapes: [
      { kind: 'circle', cx: 80, cy: 60, r: 36, fill: C.surfaceContainerLowest },
      { kind: 'path', d: 'M52 52 Q80 30 108 52', stroke: C.warning, strokeWidth: 6 },
      { kind: 'path', d: 'M62 66 Q80 52 98 66', stroke: C.warning, strokeWidth: 5 },
      { kind: 'path', d: 'M56 86 L104 34', stroke: C.error, strokeWidth: 6 },
    ],
  },
};

export const CATEGORY_DEFAULT_COVERS: Record<CategoryIllustrationSlug, IllustrationKey> = {
  wellness: 'cover_wellness',
  cafes: 'cover_cafes',
  sports: 'cover_sports',
  outdoors: 'cover_outdoors',
  'board-games': 'cover_board_games',
  creative: 'cover_creative',
  'books-film': 'cover_books_film',
  'tech-social': 'cover_tech_social',
  'sound-bath': 'cover_sound_bath',
};

/**
 * Resolve either a category slug ('board-games') or DB default_cover_key ('cover_board_games')
 * cleanly to its bundled illustration specification (UI_UX_BRIEF §15.2 & BACKEND_SCHEMA_API §4.4).
 */
export function resolveCategoryCoverIllustration(
  slugOrCoverKey?: string | null,
): EditorialIllustrationSpec {
  if (!slugOrCoverKey) {
    return EDITORIAL_ILLUSTRATIONS.cover_outdoors;
  }

  const normalizedKey = slugOrCoverKey
    .trim()
    .toLowerCase()
    .replace(/^cover_/, '')
    .replace(/_/g, '-') as CategoryIllustrationSlug;

  const mappedKey = CATEGORY_DEFAULT_COVERS[normalizedKey];
  return EDITORIAL_ILLUSTRATIONS[mappedKey ?? 'cover_outdoors'];
}
