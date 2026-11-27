import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { motionDurations, motionEasing, getMotionDuration } from './motion';
import { elevation, radii } from './shapes';
import { spacing } from './spacing';
import { darkColors, lightColors, type ThemeColors } from './tokens';
import {
  EXTROLY_FONTS,
  TABULAR_NUMS_STYLE,
  formatInrParts,
  getTextStyle,
  typography,
} from './typography';

export interface AppTheme {
  mode: 'light' | 'dark';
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
}

/**
 * Active Light-Mode theme provider for EXTROLY MVP (darkColors exported separately for Phase 2).
 */
export function ThemeProvider({
  children,
  fontsLoaded = true,
}: ThemeProviderProps): React.JSX.Element {
  const reducedMotion = useReducedMotion();

  const value = useMemo<AppTheme>(
    () => ({
      mode: 'light',
      colors: lightColors,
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
    [reducedMotion, fontsLoaded],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}

export {
  EXTROLY_FONTS,
  TABULAR_NUMS_STYLE,
  darkColors,
  elevation,
  formatInrParts,
  getMotionDuration,
  getTextStyle,
  lightColors,
  motionDurations,
  motionEasing,
  radii,
  spacing,
  typography,
};

export * from './tokens';
export * from './typography';
export * from './spacing';
export * from './shapes';
export * from './motion';
