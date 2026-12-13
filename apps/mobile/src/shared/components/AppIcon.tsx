import React from 'react';
import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { APP_ICON_NAMES, ICON_GLYPHS, type AppIconName } from './iconGlyphs';

export { APP_ICON_NAMES };
export type { AppIconName };

/** Canonical Material Symbols size scale covering Stitch prototypes and MVP components. */
export type AppIconSize = 12 | 14 | 15 | 16 | 18 | 20 | 22 | 24 | 28 | 30 | 72 | number;

export interface AppIconProps {
  name: AppIconName;
  size?: AppIconSize;
  filled?: boolean;
  color?: string;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Material Symbols Outlined vector icon wrapper enforcing canonical sizes & FILL rules across
 * all 209 Stitch icons deterministically on iOS, Android, Web, and Jest.
 */
export function AppIcon({
  name,
  size = 20,
  filled = false,
  color,
  accessibilityLabel,
  testID,
}: AppIconProps): React.JSX.Element {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.onSurface;
  const glyph = ICON_GLYPHS[name] ?? ICON_GLYPHS.help;
  const pathData = filled && glyph.filled ? glyph.filled : glyph.outlined;

  if (Platform.OS === 'web') {
    return React.createElement(
      'svg',
      {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        role: accessibilityLabel ? 'img' : undefined,
        'aria-label': accessibilityLabel,
        'aria-hidden': accessibilityLabel ? undefined : true,
        'data-testid': testID ?? `app-icon-${name}`,
      },
      React.createElement('path', { d: pathData, fill: resolvedColor }),
    );
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      accessible={Boolean(accessibilityLabel)}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
      testID={testID ?? `app-icon-${name}`}
    >
      <Path d={pathData} fill={resolvedColor} />
    </Svg>
  );
}
