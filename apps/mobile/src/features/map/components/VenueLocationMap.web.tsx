import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon, EditorialIllustration, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { resolveMapCategory } from '../mapboxStyle';

export interface VenueLocationMapProps {
  latitude: number;
  longitude: number;
  label: string;
  categorySlug?: string;
  categoryIcon?: string;
  zoomLevel?: number;
  height?: number;
  interactive?: boolean;
  testID?: string;
}

export function VenueLocationMap({
  label,
  categorySlug = 'activity',
  categoryIcon,
  height = 228,
  testID,
}: VenueLocationMapProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const resolved = resolveMapCategory(categorySlug);
  const iconName: AppIconName =
    resolved.icon !== 'place'
      ? resolved.icon
      : categoryIcon && (APP_ICON_NAMES as readonly string[]).includes(categoryIcon)
        ? (categoryIcon as AppIconName)
        : 'location_on';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Venue pin in ${label}`}
      style={[
        styles.container,
        {
          height,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      testID={testID ?? 'venue-location-map'}
    >
      <EditorialIllustration
        name="pune_map_canvas"
        height={height}
        borderRadius={radii.xl}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.pinBadge,
          elevation.level2,
          {
            backgroundColor: resolved.color || colors.primary,
            borderColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <AppIcon name={iconName} size={20} color={colors.onPrimary} />
      </View>
      <View
        style={[
          styles.labelPill,
          elevation.level1,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderColor: colors.outlineVariant,
            borderRadius: radii.full,
          },
        ]}
      >
        <AppIcon name="location_on" size={14} color={colors.primary} />
        <Text
          numberOfLines={1}
          style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelPill: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '82%',
  },
});
