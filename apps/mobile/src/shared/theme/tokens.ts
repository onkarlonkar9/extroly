/**
 * Verified EXTROLY color palette ("Crisp Pune Social Atlas") derived from extroly_design_system.md
 * and audited in docs/design/UI_UX_BRIEF.md (§7.1-§7.3, §18.1).
 *
 * MVP runs exclusively in Light Mode; Dark tokens are typed for Phase 2 readiness.
 */

export interface ThemeColors {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  cardSurface: string;
  elevatedSurface: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  /** Borders & non-text UI bounds ONLY — NEVER use for readable body or caption text. */
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  success: string;
  onSuccess: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  onWarning: string;
  warningContainer: string;
  onWarningContainer: string;
  disabledContainer: string;
  onDisabled: string;
  disabledOutline: string;
  scrimModal: string;
  scrimHero: string;
  pinActiveBg: string;
  pinActiveText: string;
  pinInactiveBg: string;
  pinInactiveBorder: string;
  shadow: string;
}

export const lightColors: ThemeColors = {
  primary: '#0037B0',
  onPrimary: '#FFFFFF',
  primaryContainer: '#1D4ED8',
  onPrimaryContainer: '#CAD3FF',
  secondary: '#00677F',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#8EE0FD',
  onSecondaryContainer: '#00647B',
  tertiary: '#7F2500',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#A73400',
  onTertiaryContainer: '#FFC9B7',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',
  background: '#F6FAFE',
  onBackground: '#171C1F',
  surface: '#F6FAFE',
  surfaceDim: '#D6DADE',
  surfaceBright: '#F6FAFE',
  surfaceContainerLowest: '#FFFFFF',
  cardSurface: '#FFFFFF',
  elevatedSurface: '#FFFFFF',
  surfaceContainerLow: '#F0F4F8',
  surfaceContainer: '#EAEEF2',
  surfaceContainerHigh: '#E4E9ED',
  surfaceContainerHighest: '#DFE3E7',
  onSurface: '#171C1F',
  surfaceVariant: '#E0E1F4',
  onSurfaceVariant: '#434655',
  outline: '#747686',
  outlineVariant: '#C4C5D7',
  inverseSurface: '#2C3134',
  inverseOnSurface: '#EDF1F5',
  inversePrimary: '#B7C4FF',
  success: '#146C2E',
  onSuccess: '#FFFFFF',
  successContainer: '#DCFCE7',
  onSuccessContainer: '#0F5323',
  warning: '#9A5000',
  onWarning: '#FFFFFF',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#78350F',
  disabledContainer: '#E4E9ED',
  onDisabled: '#747686',
  disabledOutline: '#C4C5D7',
  scrimModal: 'rgba(44, 49, 52, 0.58)',
  scrimHero: 'rgba(44, 49, 52, 0.68)',
  pinActiveBg: '#1D4ED8',
  pinActiveText: '#FFFFFF',
  pinInactiveBg: '#FFFFFF',
  pinInactiveBorder: '#C4C5D7',
  shadow: '#000000',
};

/** Phase 2 dark palette — stored and typed for future Appearance toggle, inactive in MVP. */
export const darkColors: ThemeColors = {
  primary: '#B7C4FF',
  onPrimary: '#002682',
  primaryContainer: '#1D4ED8',
  onPrimaryContainer: '#CAD3FF',
  secondary: '#80D2EE',
  onSecondary: '#003543',
  secondaryContainer: '#01728B',
  onSecondaryContainer: '#C6EFFF',
  tertiary: '#FFB59C',
  onTertiary: '#5C1900',
  tertiaryContainer: '#A73400',
  onTertiaryContainer: '#FFC9B7',
  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
  background: '#0F1417',
  onBackground: '#DFE3E7',
  surface: '#0F1417',
  surfaceDim: '#0F1417',
  surfaceBright: '#353A3D',
  surfaceContainerLowest: '#0A0F12',
  cardSurface: '#0A0F12',
  elevatedSurface: '#171C1F',
  surfaceContainerLow: '#171C1F',
  surfaceContainer: '#1B2023',
  surfaceContainerHigh: '#262B2E',
  surfaceContainerHighest: '#313539',
  onSurface: '#DFE3E7',
  surfaceVariant: '#434655',
  onSurfaceVariant: '#C4C5D7',
  outline: '#8E90A0',
  outlineVariant: '#434655',
  inverseSurface: '#DFE3E7',
  inverseOnSurface: '#2C3134',
  inversePrimary: '#2151DA',
  success: '#6DD58C',
  onSuccess: '#003915',
  successContainer: '#0F5323',
  onSuccessContainer: '#C2F7D0',
  warning: '#FBBF24',
  onWarning: '#422006',
  warningContainer: '#78350F',
  onWarningContainer: '#FEF3C7',
  disabledContainer: '#262B2E',
  onDisabled: '#8E90A0',
  disabledOutline: '#434655',
  scrimModal: 'rgba(10, 15, 18, 0.72)',
  scrimHero: 'rgba(10, 15, 18, 0.75)',
  pinActiveBg: '#1D4ED8',
  pinActiveText: '#FFFFFF',
  pinInactiveBg: '#171C1F',
  pinInactiveBorder: '#434655',
  shadow: '#000000',
};

function linearizeChannel(channel255: number): number {
  const sRgb = channel255 / 255;
  return sRgb <= 0.03928 ? sRgb / 12.92 : Math.pow((sRgb + 0.055) / 1.055, 2.4);
}

/** Parse a 6-digit hex color (#RRGGBB) into relative WCAG 2.1 luminance [0, 1]. */
export function getRelativeLuminance(hex: string): number {
  const normalized = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid 6-digit hex color: ${hex}`);
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);

  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

/** Compute exact WCAG 2.1 contrast ratio between two 6-digit hex colors. */
export function calculateContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
