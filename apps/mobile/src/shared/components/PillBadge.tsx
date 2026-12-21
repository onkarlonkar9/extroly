import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export type PillBadgeTone =
  'neutral' | 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'error' | 'inverse';

export interface PillBadgeProps {
  label: string;
  tone?: PillBadgeTone;
  iconName?: AppIconName;
  iconFilled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Compact informational status or category pill badge enforcing WCAG AA/AAA token pairs.
 */
export function PillBadge({
  label,
  tone = 'neutral',
  iconName,
  iconFilled = true,
  style,
  testID,
}: PillBadgeProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  const palette = (() => {
    switch (tone) {
      case 'primary':
        return {
          bg: colors.primaryContainer,
          text: colors.onPrimary,
          border: colors.primaryContainer,
        };
      case 'secondary':
        return {
          bg: colors.secondaryContainer,
          text: colors.onSecondaryContainer,
          border: colors.secondaryContainer,
        };
      case 'tertiary':
        return {
          bg: colors.tertiaryContainer,
          text: colors.onPrimary,
          border: colors.tertiaryContainer,
        };
      case 'success':
        return {
          bg: colors.successContainer,
          text: colors.onSuccessContainer,
          border: colors.successContainer,
        };
      case 'warning':
        return {
          bg: colors.warningContainer,
          text: colors.onWarningContainer,
          border: colors.warningContainer,
        };
      case 'error':
        return {
          bg: colors.errorContainer,
          text: colors.onErrorContainer,
          border: colors.errorContainer,
        };
      case 'inverse':
        return {
          bg: colors.inverseSurface,
          text: colors.inverseOnSurface,
          border: colors.inverseSurface,
        };
      case 'neutral':
        return {
          bg: colors.surfaceContainerLow,
          text: colors.onSurfaceVariant,
          border: colors.outlineVariant,
        };
    }
  })();

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[
        styles.pill,
        {
          borderRadius: radii.full,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: tone === 'neutral' ? 1 : 0,
        },
        style,
      ]}
      testID={testID}
    >
      {iconName ? (
        <AppIcon name={iconName} size={15} filled={iconFilled} color={palette.text} />
      ) : null}
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        numberOfLines={1}
        style={[getTextStyle('label-md', fontsLoaded), styles.text, { color: palette.text }]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    flexShrink: 0,
  },
});
