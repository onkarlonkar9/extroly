import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export interface PickerFieldProps {
  label: string;
  value?: string | null;
  placeholder: string;
  onPress: () => void;
  iconName?: AppIconName;
  errorMessage?: string | null;
  warningMessage?: string | null;
  disabled?: boolean;
  monospaceValue?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Pressable selector field for Neighborhoods, Dates, Times, and Map Venue pins (UI_UX_BRIEF §11.3).
 */
export function PickerField({
  label,
  value,
  placeholder,
  onPress,
  iconName = 'expand_more',
  errorMessage,
  warningMessage,
  disabled = false,
  monospaceValue = false,
  accessibilityHint,
  style,
  testID,
}: PickerFieldProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const hasValue = Boolean(value && value.trim().length > 0);
  const hasError = Boolean(errorMessage && errorMessage.trim().length > 0);
  const hasWarning = !hasError && Boolean(warningMessage && warningMessage.trim().length > 0);

  const borderColor = disabled
    ? colors.disabledOutline
    : hasError
      ? colors.error
      : hasWarning
        ? colors.warning
        : colors.outlineVariant;

  const textToken = monospaceValue && hasValue ? 'mono-sm' : 'body-md';

  return (
    <View style={[styles.root, style]}>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
      >
        {label}
      </Text>

      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${hasValue ? value : placeholder}`}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={disabled ? undefined : onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.field,
          {
            borderRadius: radii.lg,
            backgroundColor: disabled
              ? colors.disabledContainer
              : pressed
                ? colors.surfaceVariant
                : colors.surfaceContainerLow,
            borderColor,
            borderWidth: hasError || hasWarning ? 2 : 1,
          },
        ]}
      >
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[
            getTextStyle(textToken, fontsLoaded),
            styles.valueText,
            {
              color: disabled
                ? colors.onDisabled
                : hasValue
                  ? colors.onSurface
                  : colors.onSurfaceVariant,
            },
          ]}
        >
          {hasValue ? value : placeholder}
        </Text>
        <AppIcon
          name={iconName}
          size={20}
          color={disabled ? colors.onDisabled : colors.onSurfaceVariant}
        />
      </Pressable>

      {hasError ? (
        <View accessibilityLiveRegion="assertive" accessibilityRole="alert" style={styles.errorRow}>
          <AppIcon name="error" size={15} filled color={colors.error} />
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.3}
            style={[getTextStyle('label-sm', fontsLoaded), styles.msgText, { color: colors.error }]}
          >
            {errorMessage}
          </Text>
        </View>
      ) : null}

      {hasWarning ? (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.warningBox,
            { backgroundColor: colors.warningContainer, borderRadius: radii.sm },
          ]}
        >
          <AppIcon name="warning" size={15} filled color={colors.onWarningContainer} />
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.3}
            style={[
              getTextStyle('label-sm', fontsLoaded),
              styles.msgText,
              { color: colors.onWarningContainer },
            ]}
          >
            {warningMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  field: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  valueText: {
    flex: 1,
    flexShrink: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  msgText: {
    flex: 1,
    flexShrink: 1,
  },
});
