import React, { useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function VenuePinPickerMapFallback({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number) => void;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [size, setSize] = useState({ width: 1, height: 1 });
  const selectPoint = (x: number, y: number) => {
    const normalizedX = Math.max(0, Math.min(1, x / size.width));
    const normalizedY = Math.max(0, Math.min(1, y / size.height));
    onChange(19 - normalizedY, 73 + normalizedX * 1.5);
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) =>
      selectPoint(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderMove: (event) =>
      selectPoint(event.nativeEvent.locationX, event.nativeEvent.locationY),
  });
  const left = Math.max(0, Math.min(100, ((longitude - 73) / 1.5) * 100));
  const top = Math.max(0, Math.min(100, ((19 - latitude) / 1) * 100));

  return (
    <View
      {...responder.panHandlers}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      accessibilityRole="adjustable"
      accessibilityLabel="Schematic Pune map. Drag to place a public venue pin."
      style={[styles.map, { borderRadius: radii.xl, backgroundColor: colors.surfaceContainerLow }]}
      testID="venue-pin-map-fallback"
    >
      <View
        style={[styles.road, styles.roadOne, { backgroundColor: colors.surfaceContainerLowest }]}
      />
      <View
        style={[styles.road, styles.roadTwo, { backgroundColor: colors.surfaceContainerLowest }]}
      />
      <View
        style={[styles.road, styles.roadThree, { backgroundColor: colors.surfaceContainerLowest }]}
      />
      <View style={[styles.park, { backgroundColor: colors.secondaryContainer }]} />
      <View
        style={[
          styles.pin,
          {
            left: `${left}%`,
            top: `${top}%`,
            backgroundColor: colors.primaryContainer,
            borderColor: colors.surfaceContainerLowest,
          },
        ]}
      />
      <View style={styles.labels} pointerEvents="none">
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          PUNE · PUBLIC VENUE AREA
        </Text>
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Drag the pin to set the location
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 190,
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 12,
  },
  road: { position: 'absolute', opacity: 0.85 },
  roadOne: {
    height: 9,
    width: '125%',
    left: '-12%',
    top: '35%',
    transform: [{ rotate: '-15deg' }],
  },
  roadTwo: { height: 8, width: '120%', left: '-10%', top: '68%', transform: [{ rotate: '13deg' }] },
  roadThree: {
    width: 7,
    height: '140%',
    left: '60%',
    top: '-18%',
    transform: [{ rotate: '20deg' }],
  },
  park: {
    width: 72,
    height: 55,
    borderRadius: 18,
    position: 'absolute',
    left: '20%',
    top: '15%',
    opacity: 0.8,
  },
  pin: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderWidth: 3,
    borderRadius: 12,
    marginLeft: -11,
    marginTop: -11,
  },
  labels: { flex: 1, justifyContent: 'space-between' },
});
