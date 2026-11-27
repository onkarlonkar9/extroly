import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon } from './AppIcon';

export interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Feed section header with optional Cobalt "See all ->" link maintaining >= 44dp touch height.
 */
export function SectionHeader({
  title,
  actionLabel = 'See all',
  onActionPress,
  style,
  testID,
}: SectionHeaderProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();

  return (
    <View style={[styles.row, style]} testID={testID}>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        accessibilityRole="header"
        style={[
          getTextStyle('headline-sm', fontsLoaded),
          styles.title,
          { color: colors.onSurface },
        ]}
      >
        {title}
      </Text>

      {onActionPress ? (
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 4 }}
          onPress={onActionPress}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
        >
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.25}
            style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}
          >
            {actionLabel}
          </Text>
          <AppIcon name="arrow_forward" size={15} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    flexShrink: 1,
  },
  actionRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.75,
  },
});
