import { Easing } from 'react-native';

/**
 * Motion timing tokens aligned with UI_UX_BRIEF §16.1 & extroly_design_system.md.
 */
export const motionDurations = {
  stateChange: 100,
  surfaceEnter: 220,
  surfaceExit: 150,
} as const;

export type MotionDurationKey = keyof typeof motionDurations;

export const motionEasing = {
  stateChange: Easing.out(Easing.ease),
  surfaceEnter: Easing.bezier(0.2, 0.0, 0.0, 1.0),
  surfaceExit: Easing.bezier(0.3, 0.0, 1.0, 1.0),
} as const;

/** Respect OS reduced-motion preference cleanly by collapsing transition durations to 0ms. */
export function getMotionDuration(key: MotionDurationKey, reducedMotion: boolean): number {
  return reducedMotion ? 0 : motionDurations[key];
}
