/**
 * Strict 4dp spacing grid and canonical layout clearance constants (UI_UX_BRIEF §9.1-§9.2).
 */
export const spacing = {
  gutterXs: 4,
  gutterSm: 8,
  gutterMd: 12,
  gutterLg: 16,
  pageMargin: 16,
  sheetHeaderHorizontal: 20,
  gutterXl: 24,
  section: 32,
  tabBarHeight: 64,
  tabScrollBottomClearance: 96,
  stickyFooterHeight: 72,
  stickyScrollBottomClearance: 100,
  minTouchTargetAndroid: 48,
  minTouchTargetIos: 44,
  maxTabletContentWidth: 520,
} as const;

export type SpacingToken = keyof typeof spacing;
