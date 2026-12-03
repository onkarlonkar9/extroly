import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { AppIcon } from './AppIcon';
import { getTextStyle, useTheme } from '../theme';

export interface NetworkErrorBannerProps {
  visible: boolean;
  message: string;
  onRetry: () => void;
  testID?: string;
}

/**
 * Inline error banner with retry button for network/API failures.
 * Uses error container color for visibility without blocking content.
 */
export function NetworkErrorBanner({
  visible,
  message,
  onRetry,
  testID,
}: NetworkErrorBannerProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();

  if (!visible) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: colors.errorContainer,
          borderRadius: radii.lg,
        },
      ]}
      testID={testID}
    >
      <AppIcon name="error" size={20} color={colors.onErrorContainer} />
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[
          getTextStyle('body-sm', fontsLoaded),
          styles.message,
          { color: colors.onErrorContainer },
        ]}
      >
        {message}
      </Text>
      <Button label="Retry" compact variant="tertiary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  message: {
    flex: 1,
  },
});
