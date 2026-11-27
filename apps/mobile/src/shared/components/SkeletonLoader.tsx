import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';

export interface SkeletonLoaderProps {
  variant?: 'card' | 'listRow' | 'block';
  count?: number;
  height?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Layout-preserving shimmer skeleton using opacity-only GPU animation (`0.55 <-> 1.0`).
 * Freezes immediately at solid tint when OS Reduce Motion is enabled (UI_UX_BRIEF §16.2).
 */
export function SkeletonLoader({
  variant = 'card',
  count = 3,
  height = 88,
  accessibilityLabel = 'Loading content',
  style,
  testID = 'skeleton-loader',
}: SkeletonLoaderProps): React.JSX.Element {
  const { colors, motion, radii } = useTheme();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (motion.reducedMotion) {
      pulse.setValue(1);
      return undefined;
    }

    pulse.setValue(0.55);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.55,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => {
      loop.stop();
    };
  }, [motion.reducedMotion, pulse]);

  const items = Array.from({ length: Math.max(1, count) }, (_, idx) => idx);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }}
      style={[styles.stack, style]}
      testID={testID}
    >
      {items.map((idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.item,
            {
              opacity: pulse,
              borderRadius: radii.xl,
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              minHeight: variant === 'block' ? height : undefined,
            },
          ]}
        >
          {variant === 'card' ? (
            <View style={styles.cardRow}>
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: radii.md,
                  backgroundColor: colors.surfaceContainerHigh,
                }}
              />
              <View style={styles.lines}>
                <View
                  style={{
                    height: 16,
                    width: '72%',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surfaceContainerHigh,
                  }}
                />
                <View
                  style={{
                    height: 12,
                    width: '54%',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surfaceContainer,
                  }}
                />
                <View
                  style={{
                    height: 12,
                    width: '40%',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surfaceContainer,
                  }}
                />
              </View>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radii.full,
                  backgroundColor: colors.surfaceContainerHigh,
                }}
              />
            </View>
          ) : variant === 'listRow' ? (
            <View style={styles.cardRow}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radii.full,
                  backgroundColor: colors.surfaceContainerHigh,
                }}
              />
              <View style={styles.lines}>
                <View
                  style={{
                    height: 14,
                    width: '65%',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surfaceContainerHigh,
                  }}
                />
                <View
                  style={{
                    height: 12,
                    width: '45%',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surfaceContainer,
                  }}
                />
              </View>
            </View>
          ) : (
            <View
              style={{
                flex: 1,
                borderRadius: radii.md,
                backgroundColor: colors.surfaceContainerHigh,
              }}
            />
          )}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 12,
  },
  item: {
    padding: 12,
    borderWidth: 1,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
});
