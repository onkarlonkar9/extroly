import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export interface FilterChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'primary' | 'secondary';
  iconName?: AppIconName;
  compact?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Interactive filter/interest chip guaranteeing >= 48dp touch targets via hitSlop
 * and dynamic OS font scaling without clipping labels.
 */
export function FilterChip({
  label,
  selected = false,
  onPress,
  tone = 'primary',
  iconName,
  compact = false,
  disabled = false,
  style,
  testID,
}: FilterChipProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  const resolveStyle = (pressed: boolean) => {
    if (disabled) {
      return {
        bg: colors.disabledContainer,
        border: colors.disabledOutline,
        text: colors.onDisabled,
      };
    }
    if (selected) {
      if (tone === 'secondary') {
        return {
          bg: colors.secondaryContainer,
          border: colors.primary,
          text: colors.onSecondaryContainer,
        };
      }
      return {
        bg: pressed ? colors.primary : colors.primaryContainer,
        border: pressed ? colors.primary : colors.primaryContainer,
        text: colors.onPrimary,
      };
    }
    return {
      bg: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
      border: colors.outlineVariant,
      text: colors.onSurface,
    };
  };

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={compact ? { top: 7, bottom: 7, left: 6, right: 6 } : { top: 6, bottom: 6, left: 6, right: 6 }}
      onPress={disabled ? undefined : onPress}
      testID={testID}
      style={({ pressed }) => {
        const palette = resolveStyle(pressed && !disabled);
        return [
          styles.chip,
          compact && styles.chipCompact,
          {
            borderRadius: radii.full,
            backgroundColor: palette.bg,
            borderColor: palette.border,
          },
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const palette = resolveStyle(pressed && !disabled);
        return (
          <>
            {iconName ? (
              <AppIcon
                name={iconName}
                size={compact ? 14 : 15}
                filled={selected}
                color={palette.text}
              />
            ) : null}
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.35}
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[getTextStyle('label-md', fontsLoaded), styles.label, { color: palette.text }]}
            >
              {label}
            </Text>
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    minWidth: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  chipCompact: {
    minHeight: 34,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  label: {
    flexShrink: 1,
  },
});
