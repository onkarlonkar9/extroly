import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type Insets,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export type IconButtonVisualSize = 'compact' | 'standard' | 'floating';
export type IconButtonSurface = 'elevated' | 'neutral' | 'primary';

const VISUAL_DIAMETER: Record<IconButtonVisualSize, number> = {
  compact: 32,
  standard: 36,
  floating: 40,
};

/** Compute symmetric hitSlop guaranteeing interactive target >= 48x48dp (UI_UX_BRIEF §18.2). */
export function computeMinimumTouchHitSlop(visualSizeDp: number, minTargetDp = 48): Insets {
  const deficit = Math.max(0, Math.ceil((minTargetDp - visualSizeDp) / 2));
  return {
    top: deficit,
    bottom: deficit,
    left: deficit,
    right: deficit,
  };
}

export interface IconButtonProps {
  iconName: AppIconName;
  accessibilityLabel: string;
  onPress?: (event: GestureResponderEvent) => void;
  size?: IconButtonVisualSize;
  surface?: IconButtonSurface;
  filled?: boolean;
  iconColor?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Circular icon action button applying mandatory >= 48dp hitSlop over 32/36/40dp visuals.
 */
export function IconButton({
  iconName,
  accessibilityLabel,
  onPress,
  size = 'standard',
  surface = 'elevated',
  filled = false,
  iconColor,
  disabled = false,
  loading = false,
  style,
  testID,
}: IconButtonProps): React.JSX.Element {
  const { colors, elevation, radii } = useTheme();
  const diameter = VISUAL_DIAMETER[size];
  const hitSlop = computeMinimumTouchHitSlop(diameter, 48);
  const isDisabled = disabled || loading;

  const getVisualPalette = (pressed: boolean) => {
    if (isDisabled) {
      return {
        backgroundColor: colors.disabledContainer,
        borderColor: colors.disabledOutline,
        glyphColor: colors.onDisabled,
      };
    }

    if (surface === 'primary') {
      return {
        backgroundColor: pressed ? colors.primary : colors.primaryContainer,
        borderColor: 'transparent',
        glyphColor: iconColor ?? colors.onPrimary,
      };
    }

    if (surface === 'neutral') {
      return {
        backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
        borderColor: colors.outlineVariant,
        glyphColor: iconColor ?? colors.onSurface,
      };
    }

    return {
      backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLowest,
      borderColor: colors.outlineVariant,
      glyphColor: iconColor ?? colors.onSurface,
    };
  };

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={hitSlop}
      onPress={isDisabled ? undefined : onPress}
      testID={testID}
      style={({ pressed }) => {
        const palette = getVisualPalette(pressed && !isDisabled);
        return [
          styles.circle,
          {
            width: diameter,
            height: diameter,
            borderRadius: radii.full,
            backgroundColor: palette.backgroundColor,
            borderColor: palette.borderColor,
            borderWidth: surface === 'primary' ? 0 : 1,
          },
          pressed && !isDisabled && styles.pressed,
          size === 'floating' ? elevation.level2 : undefined,
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const palette = getVisualPalette(pressed && !isDisabled);
        if (loading) {
          return <ActivityIndicator size="small" color={palette.glyphColor} />;
        }
        return (
          <AppIcon
            name={iconName}
            size={size === 'floating' ? 20 : 18}
            filled={filled}
            color={palette.glyphColor}
          />
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.95 }],
  },
});
