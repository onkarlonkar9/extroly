import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function MapEmptyOverlay({
  onZoomOut,
  onCreatePlan,
}: {
  onZoomOut: () => void;
  onCreatePlan: () => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  return (
    <View
      style={[
        styles.card,
        elevation.level2,
        {
          borderRadius: radii.xl,
          borderColor: colors.outlineVariant,
          backgroundColor: colors.surfaceContainerLowest,
        },
      ]}
      testID="map-empty-overlay"
    >
      <Text
        accessibilityRole="header"
        style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
      >
        No upcoming plans in this area
      </Text>
      <View style={styles.actions}>
        <Button
          label="Zoom out to all Pune"
          compact
          variant="secondary"
          onPress={onZoomOut}
          testID="map-empty-zoom-out"
        />
        <Button
          label="Create plan here"
          compact
          onPress={onCreatePlan}
          testID="map-empty-create-plan"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 138,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    gap: 10,
  },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
