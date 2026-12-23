import React from 'react';
import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const GOOGLE_PATHS = [
  { fill: '#4285F4', d: 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z' },
  { fill: '#34A853', d: 'M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z' },
  { fill: '#FBBC05', d: 'M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z' },
  { fill: '#EA4335', d: 'M12 5.37c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.5 10.5 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9c.87-2.6 3.3-4.53 6.16-4.53Z' },
];

/** Multicolor Google G mark for the Google sign-in action. */
export function GoogleMark(): React.JSX.Element {
  if (Platform.OS === 'web') {
    return React.createElement(
      'svg',
      { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true },
      GOOGLE_PATHS.map(({ fill, d }, index) =>
        React.createElement('path', { key: index, fill, d }),
      ),
    );
  }

  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" accessible={false}>
      {GOOGLE_PATHS.map(({ fill, d }, index) => (
        <Path key={index} fill={fill} d={d} />
      ))}
    </Svg>
  );
}
