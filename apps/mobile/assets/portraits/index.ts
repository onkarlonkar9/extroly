/* eslint-disable @typescript-eslint/no-require-imports */
export const DEMO_PORTRAITS = {
  priya: require('./avatar-priya.webp') as number,
  aarav: require('./avatar-aarav.webp') as number,
  sanjay: require('./avatar-sanjay.webp') as number,
  meera: require('./avatar-meera.webp') as number,
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

export type DemoPortraitKey = keyof typeof DEMO_PORTRAITS;
