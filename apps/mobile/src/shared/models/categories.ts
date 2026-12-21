import type { ActivityVibeTag } from '@extroly/contracts';
import type { AppIconName } from '../components/AppIcon';
import { APP_ICON_NAMES } from '../components/iconGlyphs';

export interface CanonicalCategorySpec {
  slug: string;
  /** Concise single-word label for compact icon grids and quick pills. */
  shortLabel: string;
  /** Full canonical label for filter sheets, badges, and landing screens. */
  label: string;
  iconName: AppIconName;
  tone: 'primary' | 'warning' | 'secondary' | 'success';
  tint: 'primary' | 'secondary' | 'primaryContainer';
}

export const CANONICAL_CATEGORIES: readonly CanonicalCategorySpec[] = [
  {
    slug: 'wellness',
    shortLabel: 'Wellness',
    label: 'Wellness',
    iconName: 'self_improvement',
    tone: 'primary',
    tint: 'primary',
  },
  {
    slug: 'cafes',
    shortLabel: 'Cafes',
    label: 'Cafes & Food',
    iconName: 'local_cafe',
    tone: 'warning',
    tint: 'secondary',
  },
  {
    slug: 'sports',
    shortLabel: 'Sports',
    label: 'Sports & Turfs',
    iconName: 'sports_tennis',
    tone: 'secondary',
    tint: 'primary',
  },
  {
    slug: 'outdoors',
    shortLabel: 'Outdoors',
    label: 'Outdoors & Treks',
    iconName: 'forest',
    tone: 'success',
    tint: 'secondary',
  },
  {
    slug: 'board-games',
    shortLabel: 'Games',
    label: 'Board Games',
    iconName: 'casino',
    tone: 'warning',
    tint: 'primaryContainer',
  },
  {
    slug: 'creative',
    shortLabel: 'Creative',
    label: 'Art & Creative',
    iconName: 'palette',
    tone: 'secondary',
    tint: 'primary',
  },
  {
    slug: 'books-film',
    shortLabel: 'Books',
    label: 'Books & Cinema',
    iconName: 'menu_book',
    tone: 'primary',
    tint: 'primaryContainer',
  },
  {
    slug: 'tech-social',
    shortLabel: 'Tech',
    label: 'Tech & Startups',
    iconName: 'bolt',
    tone: 'success',
    tint: 'secondary',
  },
];

export const VIBE_OPTION_SPECS: readonly {
  value: ActivityVibeTag;
  label: string;
  iconName: AppIconName;
}[] = [
  { value: 'beginner_friendly', label: 'Beginner friendly', iconName: 'tips_and_updates' },
  { value: 'alcohol_free', label: 'Alcohol-free', iconName: 'health_and_safety' },
  { value: 'pet_friendly', label: 'Pet friendly', iconName: 'favorite' },
  { value: 'women_only', label: 'Women-only', iconName: 'shield_with_heart' },
];

const CATEGORY_SPEC_MAP = new Map(CANONICAL_CATEGORIES.map((item) => [item.slug, item]));
const VIBE_ICON_MAP = new Map<ActivityVibeTag, AppIconName>(
  VIBE_OPTION_SPECS.map((item) => [item.value, item.iconName]),
);
const VALID_ICON_SET = new Set<string>(APP_ICON_NAMES);

export function resolveCategoryIconName(
  slug?: string | null,
  backendIconName?: string | null,
): AppIconName {
  if (slug) {
    const canonical = CATEGORY_SPEC_MAP.get(slug);
    if (canonical) return canonical.iconName;
  }
  if (backendIconName && VALID_ICON_SET.has(backendIconName)) {
    return backendIconName as AppIconName;
  }
  return 'category';
}

export function resolveVibeIconName(tag: ActivityVibeTag): AppIconName {
  return VIBE_ICON_MAP.get(tag) ?? 'auto_awesome';
}
