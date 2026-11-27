import React, { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { getTextStyle, useTheme } from '../theme';

export interface ToastBannerProps {
  visible: boolean;
  message: string;
  actionLabel?: string;
  onActionPress?: () => void;
  onDismiss: () => void;
  durationMs?: number;
  bottomOffset?: number;
  testID?: string;
}

/**
 * Non-blocking dark inverse toast banner (`3.5s` default or `5s` when actionable)
 * announcing changes cleanly to screen readers (UI_UX_BRIEF §11.5).
 */
export function ToastBanner({
  visible,
  message,
  actionLabel,
  onActionPress,
  onDismiss,
  durationMs = actionLabel ? 5000 : 3500,
  bottomOffset = 16,
  testID = 'toast-banner',
}: ToastBannerProps): React.JSX.Element | null {
  const { colors, elevation, fontsLoaded, radii } = useTheme();

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    AccessibilityInfo.announceForAccessibility(message);
    const timer = setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => clearTimeout(timer);
  }, [visible, message, durationMs, onDismiss]);

  if (!visible) {
    return null;
  }

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.wrapper, { bottom: bottomOffset }]}
      pointerEvents="box-none"
    >
      <View
        style={[
          styles.pill,
          elevation.level2,
          {
            borderRadius: radii.default,
            backgroundColor: colors.inverseSurface,
          },
        ]}
        testID={testID}
      >
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[
            getTextStyle('body-sm', fontsLoaded),
            styles.message,
            { color: colors.inverseOnSurface },
          ]}
        >
          {message}
        </Text>

        {actionLabel && onActionPress ? (
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            onPress={() => {
              onActionPress();
              onDismiss();
            }}
          >
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.25}
              style={[getTextStyle('label-md', fontsLoaded), { color: colors.inversePrimary }]}
            >
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 50,
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    maxWidth: 480,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  message: {
    flex: 1,
    flexShrink: 1,
  },
});
