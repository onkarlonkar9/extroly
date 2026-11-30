import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon, Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { ExploreFilterValues } from '../../../shared/models/explore';

export default function ExploreMapView({
  onSwitchToList,
}: {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
}): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="explore-map-web-fallback"
    >
      <View style={[styles.icon, { backgroundColor: colors.secondaryContainer }]}>
        <AppIcon name="map" size={30} color={colors.onSecondaryContainer} />
      </View>
      <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
        Open the map in Extroly mobile
      </Text>
      <Text
        style={[
          getTextStyle('body-md', fontsLoaded),
          styles.message,
          { color: colors.onSurfaceVariant },
        ]}
      >
        Explore filters stay in sync. Switch to the list here, or open the iOS or Android app to
        browse public Pune venues on the map.
      </Text>
      <Button label="Switch to List View" onPress={onSwitchToList} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  icon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  message: { maxWidth: 380, textAlign: 'center' },
});
