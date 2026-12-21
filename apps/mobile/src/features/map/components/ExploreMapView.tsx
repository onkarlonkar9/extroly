import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { Button } from '../../../shared/components';
import type { ExploreFilterValues } from '../../../shared/models/explore';

export interface ExploreMapViewProps {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
  onOpenSearch?: () => void;
  hasSearchQuery?: boolean;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
}

// Mapbox native module requires a Development Build with expo-dev-client
// In Expo Go or if Mapbox not configured, show a helpful message
export default function ExploreMapViewFallback({
  onSwitchToList,
}: ExploreMapViewProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.messageBox}>
        <Text
          style={[
            getTextStyle('headline-md', fontsLoaded),
            { color: colors.onSurface, textAlign: 'center' },
          ]}
        >
          Map requires Development Build
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            { color: colors.onSurfaceVariant, marginTop: 12, textAlign: 'center' },
          ]}
        >
          The interactive Pune map with real GPS locations and Snapchat-style 3D perspective
          requires a custom Development Build with Mapbox native modules.
        </Text>
        <Text
          style={[
            getTextStyle('body-sm', fontsLoaded),
            { color: colors.onSurfaceVariant, marginTop: 8, textAlign: 'center' },
          ]}
        >
          Currently running in Expo Go for quick testing.
        </Text>
        <Button
          label="Back to List"
          variant="primary"
          onPress={onSwitchToList}
          style={{ marginTop: 24 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  messageBox: {
    maxWidth: 400,
    alignItems: 'center',
  },
});
