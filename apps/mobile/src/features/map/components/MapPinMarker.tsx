import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { MapPin } from '../api/mapApi';

const CATEGORY_ICONS: Record<string, AppIconName> = {
  wellness: 'self_improvement',
  cafes: 'local_cafe',
  sports: 'sports_tennis',
  outdoors: 'forest',
};

export function MapPinMarker({
  pin,
  selected,
  onPress,
}: {
  pin: MapPin;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const iconName = CATEGORY_ICONS[pin.categorySlug] ?? 'explore';

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${pin.title}, ${pin.pinBadge}, ${pin.neighborhoodName}, ${pin.spotsLeft} spots left`}
      accessibilityHint="Opens the activity preview"
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.marker,
        elevation.level2,
        {
          borderRadius: radii.full,
          backgroundColor: selected ? colors.primaryContainer : colors.surfaceContainerLowest,
          borderColor: selected ? colors.surfaceContainerLowest : colors.outlineVariant,
          transform: [{ scale: selected ? 1.08 : pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <AppIcon name={iconName} size={15} color={selected ? colors.onPrimary : colors.primary} />
      <Text
        numberOfLines={1}
        style={[
          getTextStyle('label-sm', fontsLoaded),
          styles.label,
          { color: selected ? colors.onPrimary : colors.primary },
        ]}
      >
        {pin.pinBadge}
      </Text>
      {pin.isUrgent ? (
        <View style={[styles.urgencyDot, { backgroundColor: colors.error }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  marker: {
    minHeight: 32,
    maxWidth: 190,
    paddingHorizontal: 10,
    gap: 5,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: { flexShrink: 1 },
  urgencyDot: { width: 6, height: 6, borderRadius: 3 },
});
