import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { EDITORIAL_ILLUSTRATIONS, type IllustrationKey } from '../assets/illustrations';

export interface EditorialIllustrationProps {
  name: IllustrationKey;
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Crisp local SVG editorial illustration renderer with zero external Google URLs (UI_UX_BRIEF §15.2).
 */
export function EditorialIllustration({
  name,
  width = '100%',
  height,
  borderRadius = 14,
  style,
  testID,
}: EditorialIllustrationProps): React.JSX.Element {
  const spec = EDITORIAL_ILLUSTRATIONS[name] ?? EDITORIAL_ILLUSTRATIONS.cover_outdoors;
  const resolvedHeight = height ?? spec.viewBoxHeight;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={spec.accessibilityLabel}
      style={[styles.frame, { width, height: resolvedHeight, borderRadius }, style]}
      testID={testID ?? `illustration-${spec.key}`}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${spec.viewBoxWidth} ${spec.viewBoxHeight}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Rect width={spec.viewBoxWidth} height={spec.viewBoxHeight} fill={spec.backgroundFill} />
        {spec.shapes.map((shape, index) => {
          if (shape.kind === 'circle') {
            return (
              <Circle
                key={index}
                cx={shape.cx}
                cy={shape.cy}
                r={shape.r}
                fill={shape.fill}
                opacity={shape.opacity ?? 1}
              />
            );
          }

          if (shape.kind === 'rect') {
            return (
              <Rect
                key={index}
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                rx={shape.rx ?? 0}
                fill={shape.fill}
                opacity={shape.opacity ?? 1}
              />
            );
          }

          return (
            <Path
              key={index}
              d={shape.d}
              fill={shape.fill ?? 'none'}
              stroke={shape.stroke ?? 'none'}
              strokeWidth={shape.strokeWidth ?? 0}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={shape.opacity ?? 1}
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
});
