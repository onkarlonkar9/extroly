import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function MapEmptyOverlay({
  onZoomOut,
  onCreatePlan,
  bottomOffset = 72,
  hasActiveFilters = false,
}: {
  onZoomOut: () => void;
  onCreatePlan: () => void;
  bottomOffset?: number;
  hasActiveFilters?: boolean;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  return (
    <View
      style={[
        styles.card,
        elevation.level2,
        {
          bottom: bottomOffset,
          borderRadius: radii.xl,
          borderColor: colors.outlineVariant,
          backgroundColor: colors.surfaceContainerLowest,
        },
      ]}
      testID="map-empty-overlay"
    >
      <View style={styles.copy}>
        <Text
          accessibilityRole="header"
          style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
        >
          No upcoming plans in this area
        </Text>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {hasActiveFilters
            ? 'Clear filters to view all Pune meetups or host one nearby.'
            : 'Pan across Pune or start a hangout around here.'}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          label={hasActiveFilters ? 'Show all Pune' : 'All Pune'}
          compact
          variant="secondary"
          onPress={onZoomOut}
          style={styles.actionButton}
          testID="map-empty-zoom-out"
        />
        <Button
          label="Create plan"
          compact
          iconName="add"
          onPress={onCreatePlan}
          style={styles.actionButton}
          testID="map-empty-create-plan"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 14,
    right: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    gap: 12,
    zIndex: 42,
  },
  copy: {
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
  },
});
