import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export type ButtonVariant =
  'primary' | 'leadingIconAnchor' | 'secondary' | 'tertiary' | 'destructive' | 'destructiveOutline';

export interface ButtonProps {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: ButtonVariant;
  iconName?: AppIconName;
  customIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Canonical EXTROLY pill button system (UI_UX_BRIEF §11.2) supporting Primary,
 * LeadingIconAnchor (`40dp` left circle + centered CTA), Secondary, Tertiary, and Destructive.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  iconName,
  customIcon,
  loading = false,
  disabled = false,
  fullWidth = false,
  compact = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ButtonProps): React.JSX.Element {
  const { colors, fontsLoaded, radii, spacing } = useTheme();
  const isDisabled = disabled || loading;

  const isTertiary = variant === 'tertiary';
  const isLeadingAnchor = variant === 'leadingIconAnchor';

  const resolveColors = (pressed: boolean) => {
    if (isDisabled && !isTertiary) {
      return {
        backgroundColor: colors.disabledContainer,
        borderColor: 'transparent',
        borderWidth: 0,
        textColor: colors.onDisabled,
        spinnerColor: colors.onSurfaceVariant,
        anchorBg: colors.surfaceContainerLowest,
        anchorIcon: colors.onSurfaceVariant,
      };
    }

    switch (variant) {
      case 'primary':
      case 'leadingIconAnchor':
        return {
          backgroundColor: pressed ? colors.primary : colors.primaryContainer,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: colors.onPrimary,
          spinnerColor: colors.onPrimary,
          anchorBg: colors.surfaceContainerLowest,
          anchorIcon: colors.primaryContainer,
        };
      case 'secondary':
        return {
          backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderWidth: 1,
          textColor: colors.primary,
          spinnerColor: colors.primary,
          anchorBg: colors.surfaceContainerLowest,
          anchorIcon: colors.primary,
        };
      case 'tertiary':
        return {
          backgroundColor: pressed ? colors.surfaceVariant : 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: isDisabled ? colors.onSurfaceVariant : colors.primary,
          spinnerColor: colors.primary,
          anchorBg: 'transparent',
          anchorIcon: colors.primary,
        };
      case 'destructive':
        return {
          backgroundColor: pressed ? colors.onErrorContainer : colors.error,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: colors.onError,
          spinnerColor: colors.onError,
          anchorBg: colors.surfaceContainerLowest,
          anchorIcon: colors.error,
        };
      case 'destructiveOutline':
        return {
          backgroundColor: pressed ? colors.errorContainer : colors.surfaceContainerLowest,
          borderColor: colors.error,
          borderWidth: 1,
          textColor: colors.error,
          spinnerColor: colors.error,
          anchorBg: colors.errorContainer,
          anchorIcon: colors.error,
        };
    }
  };

  const labelStyle = getTextStyle(isTertiary && compact ? 'label-md' : 'label-lg', fontsLoaded);

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={isTertiary ? { top: 8, bottom: 8, left: 6, right: 6 } : undefined}
      onPress={isDisabled ? undefined : onPress}
      testID={testID}
      style={({ pressed }) => {
        const palette = resolveColors(pressed && !isDisabled);
        return [
          styles.base,
          {
            borderRadius: radii.full,
            backgroundColor: palette.backgroundColor,
            borderColor: palette.borderColor,
            borderWidth: palette.borderWidth,
            minHeight: isLeadingAnchor
              ? 52
              : compact
                ? spacing.minTouchTargetIos
                : spacing.minTouchTargetAndroid,
            paddingHorizontal: isLeadingAnchor
              ? 6
              : isTertiary
                ? spacing.gutterSm
                : compact
                  ? spacing.gutterLg
                  : spacing.gutterXl,
            paddingVertical: isLeadingAnchor ? 6 : spacing.gutterSm,
            width: fullWidth ? '100%' : undefined,
          },
          pressed && !isDisabled && styles.pressed,
          isLeadingAnchor && styles.leadingAnchorContainer,
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const palette = resolveColors(pressed && !isDisabled);

        if (isLeadingAnchor) {
          return (
            <>
              <View style={[styles.anchorCircle, { backgroundColor: palette.anchorBg }]}>
                {loading ? (
                  <ActivityIndicator size="small" color={palette.anchorIcon} />
                ) : (
                  <AppIcon
                    name={iconName ?? 'arrow_forward'}
                    size={20}
                    color={palette.anchorIcon}
                  />
                )}
              </View>
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.35}
                style={[labelStyle, styles.anchorLabel, { color: palette.textColor }]}
              >
                {label}
              </Text>
              <View style={styles.anchorBalanceSpacer} />
            </>
          );
        }

        return (
          <View style={styles.contentRow}>
            {loading ? (
              <ActivityIndicator size="small" color={palette.spinnerColor} />
            ) : customIcon ? (
              customIcon
            ) : iconName ? (
              <AppIcon name={iconName} size={18} color={palette.textColor} />
            ) : null}
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.35}
              style={[labelStyle, styles.label, { color: palette.textColor }]}
            >
              {label}
            </Text>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.985 }],
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
  leadingAnchorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  anchorCircle: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anchorLabel: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  anchorBalanceSpacer: {
    width: 40,
  },
});
