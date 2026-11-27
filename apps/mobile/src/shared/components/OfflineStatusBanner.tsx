import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon } from './AppIcon';

export interface OfflineStatusBannerProps {
  visible: boolean;
  message?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Non-blocking pinned connectivity strip shown when offline while preserving cached views (UI_UX_BRIEF §11.5).
 */
export function OfflineStatusBanner({
  visible,
  message = "You're offline — showing cached Pune plans",
  style,
  testID = 'offline-status-banner',
}: OfflineStatusBannerProps): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();

  if (!visible) {
    return null;
  }

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningContainer,
          borderBottomColor: colors.outlineVariant,
        },
        style,
      ]}
      testID={testID}
    >
      <AppIcon name="wifi_off" size={15} color={colors.onWarningContainer} />
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.25}
        style={[
          getTextStyle('label-md', fontsLoaded),
          styles.text,
          { color: colors.onWarningContainer },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 36,
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  text: {
    flexShrink: 1,
  },
});
