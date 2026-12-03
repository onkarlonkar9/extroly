import React, { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  useAppearanceStore,
  type AppearancePreference,
} from '../store/appearanceStore';
import { motionDurations, motionEasing, getMotionDuration } from './motion';
import { elevation, radii } from './shapes';
import { spacing } from './spacing';
import {
  calculateContrastRatio,
  darkColors,
  getRelativeLuminance,
  lightColors,
  type ThemeColors,
} from './tokens';
import {
  EXTROLY_FONTS,
  TABULAR_NUMS_STYLE,
  formatInrParts,
  getTextStyle,
  typography,
} from './typography';

export interface AppTheme {
  mode: 'light' | 'dark';
  preference: AppearancePreference;
  setPreference: (next: AppearancePreference) => Promise<void>;
  colors: ThemeColors;
  typography: typeof typography;
  spacing: typeof spacing;
  radii: typeof radii;
  elevation: typeof elevation;
  motion: {
    durations: typeof motionDurations;
    easing: typeof motionEasing;
    reducedMotion: boolean;
    getDuration: (key: keyof typeof motionDurations) => number;
  };
  fontsLoaded: boolean;
}

const defaultTheme: AppTheme = {
  mode: 'light',
  preference: 'light',
  setPreference: async () => undefined,
  colors: lightColors,
  typography,
  spacing,
  radii,
  elevation,
  motion: {
    durations: motionDurations,
    easing: motionEasing,
    reducedMotion: false,
    getDuration: (key) => motionDurations[key],
  },
  fontsLoaded: true,
};

const ThemeContext = createContext<AppTheme>(defaultTheme);

export interface ThemeProviderProps {
  children: ReactNode;
  fontsLoaded?: boolean;
  forcedMode?: 'light' | 'dark';
}

/**
 * Stitch Light/Dark theme provider backing Appearance settings ('light' | 'dark' | 'system').
 */
export function ThemeProvider({
  children,
  fontsLoaded = true,
  forcedMode,
}: ThemeProviderProps): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const osScheme = useColorScheme();
  const preference = useAppearanceStore((state) => state.preference);
  const hydrated = useAppearanceStore((state) => state.hydrated);
  const hydrate = useAppearanceStore((state) => state.hydrate);
  const setPreference = useAppearanceStore((state) => state.setPreference);

  useEffect(() => {
    if (!hydrated) {
      void hydrate();
    }
  }, [hydrate, hydrated]);

  const effectiveMode: 'light' | 'dark' =
    forcedMode ??
    (preference === 'system' ? (osScheme === 'dark' ? 'dark' : 'light') : preference);

  const value = useMemo<AppTheme>(
    () => ({
      mode: effectiveMode,
      preference,
      setPreference,
      colors: effectiveMode === 'dark' ? darkColors : lightColors,
      typography,
      spacing,
      radii,
      elevation,
      motion: {
        durations: motionDurations,
        easing: motionEasing,
        reducedMotion,
        getDuration: (key) => getMotionDuration(key, reducedMotion),
      },
      fontsLoaded,
    }),
    [effectiveMode, preference, setPreference, reducedMotion, fontsLoaded],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}

export {
  EXTROLY_FONTS,
  TABULAR_NUMS_STYLE,
  calculateContrastRatio,
  darkColors,
  elevation,
  formatInrParts,
  getMotionDuration,
  getRelativeLuminance,
  getTextStyle,
  lightColors,
  motionDurations,
  motionEasing,
  radii,
  spacing,
  typography,
};
export type { ThemeColors } from './tokens';
export type { TextTokenName } from './typography';
export type { AppearancePreference } from '../store/appearanceStore';
