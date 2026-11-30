import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type ExtrolyBrandMarkVariant = 'container' | 'splash';

export interface ExtrolyBrandMarkProps {
  variant?: ExtrolyBrandMarkVariant;
  size?: number;
  accessibilityLabel?: string;
}

/**
 * Canonical Stitch-verified EXTROLY SVG brand mark (viewBox="0 0 32 32", UI_UX_BRIEF §6.1).
 * Paths and colors match splash/code.html and home/code.html verbatim.
 */
export function ExtrolyBrandMark({
  variant = 'container',
  size = variant === 'splash' ? 46 : 20,
  accessibilityLabel = 'EXTROLY brand emblem',
}: ExtrolyBrandMarkProps): React.JSX.Element {
  if (Platform.OS === 'web') {
    const svgProps = {
      width: size,
      height: size,
      viewBox: '0 0 32 32',
      fill: 'none',
      role: 'img',
      'aria-label': accessibilityLabel,
      focusable: 'false',
      'data-testid': `extroly-brand-mark-${variant}`,
    };

    if (variant === 'splash') {
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', {
          d: 'M9 12L16 17.5L23 12',
          stroke: '#1D4ED8',
          strokeWidth: 2.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        React.createElement('circle', { cx: 16, cy: 9, r: 2.6, fill: '#00677F' }),
        React.createElement('path', {
          d: 'M9.5 23C11.5 19.2 20.5 19.2 22.5 23',
          stroke: '#0037B0',
          strokeWidth: 2.8,
          strokeLinecap: 'round',
        }),
      );
    }

    return React.createElement(
      'svg',
      svgProps,
      React.createElement('rect', { width: 32, height: 32, rx: 10, fill: '#0037B0' }),
      React.createElement('path', {
        d: 'M10 11.5L16 16L22 11.5',
        stroke: '#CAD3FF',
        strokeWidth: 2.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
      React.createElement('circle', { cx: 16, cy: 9.5, r: 2.2, fill: '#FFFFFF' }),
      React.createElement('path', {
        d: 'M10.5 22C12.2 18.8 19.8 18.8 21.5 22',
        stroke: '#FFFFFF',
        strokeWidth: 2.5,
        strokeLinecap: 'round',
      }),
    );
  }

  if (variant === 'splash') {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        testID="extroly-brand-mark-splash"
      >
        <Path
          d="M9 12L16 17.5L23 12"
          stroke="#1D4ED8"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={16} cy={9} r={2.6} fill="#00677F" />
        <Path
          d="M9.5 23C11.5 19.2 20.5 19.2 22.5 23"
          stroke="#0037B0"
          strokeWidth={2.8}
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID="extroly-brand-mark-container"
    >
      <Rect width={32} height={32} rx={10} fill="#0037B0" />
      <Path
        d="M10 11.5L16 16L22 11.5"
        stroke="#CAD3FF"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={16} cy={9.5} r={2.2} fill="#FFFFFF" />
      <Path
        d="M10.5 22C12.2 18.8 19.8 18.8 21.5 22"
        stroke="#FFFFFF"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}
