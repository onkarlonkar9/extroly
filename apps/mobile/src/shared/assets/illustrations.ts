import { lightColors } from '../theme/tokens';

export type CategoryIllustrationSlug =
  | 'wellness'
  | 'cafes'
  | 'sports'
  | 'outdoors'
  | 'board-games'
  | 'creative'
  | 'books-film'
  | 'tech-social';

export type IllustrationKey =
  | 'welcome_activity_first'
  | 'welcome_local_circle'
  | 'welcome_safe_public'
  | 'hero_home_pune'
  | 'hero_communities'
  | 'hero_profile_sky'
  | 'cover_wellness'
  | 'cover_cafes'
  | 'cover_sports'
  | 'cover_outdoors'
  | 'cover_board_games'
  | 'cover_creative'
  | 'cover_books_film'
  | 'cover_tech_social'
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
  shapes: EditorialShape[];
}

const C = lightColors;

/**
 * Local Pune-inspired flat-editorial vector artworks replacing Stitch Google image URLs (UI_UX_BRIEF §15.2).
 * Zero external CDN image URLs are allowed anywhere in the mobile app.
 */
export const EDITORIAL_ILLUSTRATIONS: Record<IllustrationKey, EditorialIllustrationSpec> = {
  welcome_activity_first: {
    key: 'welcome_activity_first',
    assetFile: 'welcome-activity-first.svg',
    title: 'Pune Morning Activity Plans',
    accessibilityLabel: 'Illustration of coffee cups and morning plans in Pune',
    viewBoxWidth: 320,
    viewBoxHeight: 200,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'circle', cx: 250, cy: 48, r: 30, fill: C.secondaryContainer, opacity: 0.7 },
      { kind: 'circle', cx: 68, cy: 152, r: 44, fill: C.surfaceVariant, opacity: 0.9 },
      {
        kind: 'rect',
        x: 52,
        y: 42,
        width: 216,
        height: 118,
        rx: 20,
        fill: C.surfaceContainerLowest,
      },
      { kind: 'circle', cx: 102, cy: 100, r: 24, fill: C.primaryContainer },
      { kind: 'rect', x: 140, y: 78, width: 100, height: 14, rx: 7, fill: C.onSurface },
      { kind: 'rect', x: 140, y: 102, width: 72, height: 10, rx: 5, fill: C.secondary },
      { kind: 'rect', x: 140, y: 122, width: 48, height: 10, rx: 5, fill: C.tertiaryContainer },
    ],
  },
  welcome_local_circle: {
    key: 'welcome_local_circle',
    assetFile: 'welcome-local-circle.svg',
    title: 'Small Real-World Pune Circles',
    accessibilityLabel: 'Illustration of four neighbors connecting over shared hobbies',
    viewBoxWidth: 320,
    viewBoxHeight: 200,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'circle', cx: 160, cy: 100, r: 74, fill: C.secondaryContainer, opacity: 0.45 },
      { kind: 'circle', cx: 124, cy: 96, r: 28, fill: C.primary },
      { kind: 'circle', cx: 196, cy: 96, r: 28, fill: C.secondary },
      { kind: 'circle', cx: 160, cy: 62, r: 24, fill: C.primaryContainer },
      { kind: 'circle', cx: 160, cy: 132, r: 24, fill: C.tertiaryContainer },
      {
        kind: 'path',
        d: 'M124 96 Q160 62 196 96 Q160 132 124 96',
        stroke: C.surfaceContainerLowest,
        strokeWidth: 4,
      },
    ],
  },
  welcome_safe_public: {
    key: 'welcome_safe_public',
    assetFile: 'welcome-safe-public.svg',
    title: 'Public Venues & Privacy Control',
    accessibilityLabel:
      'Illustration of a public park shield badge representing Pune meetup safety',
    viewBoxWidth: 320,
    viewBoxHeight: 200,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'circle', cx: 160, cy: 100, r: 70, fill: C.surfaceVariant },
      {
        kind: 'path',
        d: 'M160 36 L216 58 V102 C216 138 192 162 160 172 C128 162 104 138 104 102 V58 Z',
        fill: C.secondary,
      },
      {
        kind: 'path',
        d: 'M140 104 L154 118 L184 86',
        stroke: C.surfaceContainerLowest,
        strokeWidth: 8,
      },
      { kind: 'circle', cx: 238, cy: 148, r: 16, fill: C.secondaryContainer },
    ],
  },
  hero_home_pune: {
    key: 'hero_home_pune',
    assetFile: 'hero-home-pune.svg',
    title: 'Pune Neighborhoods & Parks',
    accessibilityLabel: 'Editorial banner of Pune trees, hills, and neighborhood cafes',
    viewBoxWidth: 390,
    viewBoxHeight: 220,
    backgroundFill: C.secondary,
    shapes: [
      { kind: 'circle', cx: 320, cy: 52, r: 44, fill: C.secondaryContainer, opacity: 0.45 },
      {
        kind: 'path',
        d: 'M0 156 Q95 104 195 148 T390 132 V220 H0 Z',
        fill: '#005166',
      },
      { kind: 'circle', cx: 88, cy: 136, r: 34, fill: C.secondaryContainer, opacity: 0.65 },
      { kind: 'circle', cx: 132, cy: 146, r: 24, fill: C.primaryContainer, opacity: 0.7 },
      {
        kind: 'rect',
        x: 236,
        y: 120,
        width: 64,
        height: 68,
        rx: 12,
        fill: C.tertiaryContainer,
        opacity: 0.8,
      },
    ],
  },
  hero_communities: {
    key: 'hero_communities',
    assetFile: 'hero-communities.svg',
    title: 'Pune Curated Communities',
    accessibilityLabel: 'Editorial header depicting overlapping Pune interest circles',
    viewBoxWidth: 390,
    viewBoxHeight: 180,
    backgroundFill: C.primaryContainer,
    shapes: [
      { kind: 'circle', cx: 70, cy: 50, r: 58, fill: C.primary, opacity: 0.65 },
      { kind: 'circle', cx: 315, cy: 118, r: 62, fill: C.secondary, opacity: 0.75 },
      { kind: 'circle', cx: 240, cy: 56, r: 22, fill: C.secondaryContainer, opacity: 0.8 },
    ],
  },
  hero_profile_sky: {
    key: 'hero_profile_sky',
    assetFile: 'hero-profile-sky.svg',
    title: 'Member Profile Sky Canvas',
    accessibilityLabel: 'Soft ocean-sky geometric profile header artwork',
    viewBoxWidth: 390,
    viewBoxHeight: 180,
    backgroundFill: C.secondary,
    shapes: [
      { kind: 'circle', cx: 330, cy: 40, r: 54, fill: C.secondaryContainer, opacity: 0.38 },
      {
        kind: 'path',
        d: 'M0 120 C110 88 260 154 390 112 V180 H0 Z',
        fill: C.primaryContainer,
        opacity: 0.55,
      },
    ],
  },
  cover_wellness: {
    key: 'cover_wellness',
    assetFile: 'cover-wellness.svg',
    title: 'Wellness & Yoga',
    accessibilityLabel: 'Sunrise calm wellness category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#E0F2FE',
    shapes: [
      { kind: 'circle', cx: 80, cy: 76, r: 34, fill: C.secondaryContainer },
      { kind: 'circle', cx: 80, cy: 76, r: 18, fill: C.secondary },
      { kind: 'path', d: 'M18 122 Q80 88 142 122 V160 H18 Z', fill: C.primaryContainer },
    ],
  },
  cover_cafes: {
    key: 'cover_cafes',
    assetFile: 'cover-cafes.svg',
    title: 'Cafes & Food',
    accessibilityLabel: 'Specialty cafe meetup category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#FFF3E8',
    shapes: [
      { kind: 'circle', cx: 80, cy: 84, r: 44, fill: C.onTertiaryContainer },
      { kind: 'rect', x: 52, y: 66, width: 52, height: 42, rx: 14, fill: C.tertiaryContainer },
      {
        kind: 'path',
        d: 'M66 54 Q70 42 74 54 M86 54 Q90 42 94 54',
        stroke: C.tertiary,
        strokeWidth: 4,
      },
    ],
  },
  cover_sports: {
    key: 'cover_sports',
    assetFile: 'cover-sports.svg',
    title: 'Sports & Fitness',
    accessibilityLabel: 'Badminton and court sports category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#E8EEFF',
    shapes: [
      { kind: 'circle', cx: 92, cy: 68, r: 36, fill: C.primaryContainer },
      { kind: 'circle', cx: 52, cy: 108, r: 16, fill: C.secondaryContainer },
      { kind: 'path', d: 'M24 128 L134 32', stroke: C.surfaceContainerLowest, strokeWidth: 6 },
    ],
  },
  cover_outdoors: {
    key: 'cover_outdoors',
    assetFile: 'cover-outdoors.svg',
    title: 'Outdoors & Treks',
    accessibilityLabel: 'Sahyadri hill walk and park trail artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#E2F5F0',
    shapes: [
      { kind: 'circle', cx: 118, cy: 42, r: 16, fill: C.tertiaryContainer },
      { kind: 'path', d: 'M10 130 L64 56 L114 130 Z', fill: C.secondary },
      { kind: 'path', d: 'M62 130 L108 72 L152 130 Z', fill: C.primaryContainer, opacity: 0.85 },
    ],
  },
  cover_board_games: {
    key: 'cover_board_games',
    assetFile: 'cover-board-games.svg',
    title: 'Board Games',
    accessibilityLabel: 'Tabletop board games category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: C.surfaceVariant,
    shapes: [
      { kind: 'rect', x: 32, y: 36, width: 64, height: 64, rx: 14, fill: C.primary },
      { kind: 'rect', x: 64, y: 64, width: 64, height: 64, rx: 14, fill: C.secondary },
      { kind: 'circle', cx: 82, cy: 84, r: 6, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 108, cy: 108, r: 6, fill: C.surfaceContainerLowest },
    ],
  },
  cover_creative: {
    key: 'cover_creative',
    assetFile: 'cover-creative.svg',
    title: 'Art & Creative',
    accessibilityLabel: 'Sketching and creative circle category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#FDF0EE',
    shapes: [
      { kind: 'circle', cx: 64, cy: 76, r: 34, fill: C.tertiaryContainer, opacity: 0.85 },
      { kind: 'circle', cx: 102, cy: 88, r: 30, fill: C.primaryContainer, opacity: 0.85 },
      { kind: 'circle', cx: 82, cy: 52, r: 16, fill: C.secondaryContainer },
    ],
  },
  cover_books_film: {
    key: 'cover_books_film',
    assetFile: 'cover-books-film.svg',
    title: 'Books & Films',
    accessibilityLabel: 'Book club and cinema circle category artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'rect', x: 34, y: 44, width: 42, height: 74, rx: 8, fill: C.primary },
      { kind: 'rect', x: 82, y: 44, width: 42, height: 74, rx: 8, fill: C.secondary },
      { kind: 'rect', x: 46, y: 58, width: 20, height: 6, rx: 3, fill: C.surfaceContainerLowest },
      { kind: 'rect', x: 94, y: 58, width: 20, height: 6, rx: 3, fill: C.surfaceContainerLowest },
    ],
  },
  cover_tech_social: {
    key: 'cover_tech_social',
    assetFile: 'cover-tech-social.svg',
    title: 'Tech & Startups',
    accessibilityLabel: 'Pune tech builders and co-working social artwork',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    backgroundFill: '#EAF0FF',
    shapes: [
      { kind: 'rect', x: 30, y: 42, width: 100, height: 68, rx: 14, fill: C.primaryContainer },
      { kind: 'rect', x: 46, y: 58, width: 42, height: 8, rx: 4, fill: C.secondaryContainer },
      { kind: 'rect', x: 46, y: 74, width: 66, height: 8, rx: 4, fill: C.surfaceContainerLowest },
      { kind: 'rect', x: 58, y: 118, width: 44, height: 8, rx: 4, fill: C.primary },
    ],
  },
  empty_search: {
    key: 'empty_search',
    assetFile: 'empty-search.svg',
    title: 'No Matching Plans Yet',
    accessibilityLabel: 'Empty search results spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'circle', cx: 74, cy: 56, r: 30, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 74, cy: 56, r: 22, fill: C.surfaceVariant },
      { kind: 'path', d: 'M96 76 L116 96', stroke: C.primary, strokeWidth: 8 },
    ],
  },
  empty_inbox: {
    key: 'empty_inbox',
    assetFile: 'empty-inbox.svg',
    title: 'No Conversations Yet',
    accessibilityLabel: 'Empty inbox spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'rect', x: 36, y: 28, width: 88, height: 54, rx: 16, fill: C.primaryContainer },
      { kind: 'circle', cx: 62, cy: 55, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 80, cy: 55, r: 5, fill: C.surfaceContainerLowest },
      { kind: 'circle', cx: 98, cy: 55, r: 5, fill: C.surfaceContainerLowest },
    ],
  },
  empty_saved_plans: {
    key: 'empty_saved_plans',
    assetFile: 'empty-saved-plans.svg',
    title: 'No Saved Plans Yet',
    accessibilityLabel: 'Empty saved activities spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.surfaceContainerLow,
    shapes: [
      { kind: 'circle', cx: 80, cy: 60, r: 36, fill: C.surfaceVariant },
      {
        kind: 'path',
        d: 'M62 34 H98 V90 L80 78 L62 90 Z',
        fill: C.secondary,
      },
    ],
  },
  empty_offline: {
    key: 'empty_offline',
    assetFile: 'empty-offline.svg',
    title: 'Offline Cached Mode',
    accessibilityLabel: 'Offline network state spot illustration',
    viewBoxWidth: 160,
    viewBoxHeight: 120,
    backgroundFill: C.warningContainer,
    shapes: [
      { kind: 'circle', cx: 80, cy: 60, r: 34, fill: C.surfaceContainerLowest },
      { kind: 'path', d: 'M52 52 Q80 30 108 52', stroke: C.warning, strokeWidth: 6 },
      { kind: 'path', d: 'M56 84 L104 36', stroke: C.error, strokeWidth: 6 },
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
