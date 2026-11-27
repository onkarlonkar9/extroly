import { Platform, type ViewStyle } from 'react-native';

/**
 * Complete 7-tier corner-radius scale aligned with UI_UX_BRIEF §10.1 & extroly_design_system.md.
 */
export const radii = {
  sm: 8,
  default: 12,
  md: 14,
  lg: 16,
  xl: 20,
  '2xl': 28,
  full: 9999,
} as const;

export type RadiusToken = keyof typeof radii;

/**
 * Restrained tonal elevation system (UI_UX_BRIEF §10.2).
 * Scrollable feed cards rely on 1px outlineVariant hairlines and tonal layers instead of drop shadows.
 */
export const elevation: Record<'level0' | 'level1' | 'level2' | 'level3', ViewStyle> = {
  level0: {
    elevation: 0,
    shadowOpacity: 0,
  },
  level1: {
    elevation: 0,
    shadowOpacity: 0,
  },
  level2: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#171C1F',
      shadowOpacity: 0.08,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    default: {
      elevation: 3,
    },
  }),
  level3: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#171C1F',
      shadowOpacity: 0.14,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -2 },
    },
    default: {
      elevation: 8,
    },
  }),
};
