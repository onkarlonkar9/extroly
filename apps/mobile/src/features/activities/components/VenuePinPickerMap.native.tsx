import React from 'react';
import { StyleSheet, View } from 'react-native';
import Mapbox from '@rnmapbox/maps';
import { mobileEnv } from '../../../shared/config/env';
import { useTheme } from '../../../shared/theme';
import { VenuePinPickerMapFallback } from './VenuePinPickerMapFallback';

if (mobileEnv.mapboxToken) Mapbox.setAccessToken(mobileEnv.mapboxToken);

export function VenuePinPickerMap({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number) => void;
}): React.JSX.Element {
  const { colors } = useTheme();
  if (!mobileEnv.mapboxToken) {
    return (
      <VenuePinPickerMapFallback latitude={latitude} longitude={longitude} onChange={onChange} />
    );
  }
  const coordinate: [number, number] = [longitude, latitude];
  const readPoint = (event: { geometry?: { coordinates?: number[] } }) => {
    const point = event.geometry?.coordinates;
    if (point && Number.isFinite(point[0]) && Number.isFinite(point[1])) {
      onChange(Number(point[1]), Number(point[0]));
    }
  };

  return (
    <View style={styles.frame} testID="venue-pin-map">
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={Mapbox.StyleURL.Street}
        logoEnabled={false}
        scaleBarEnabled={false}
        onPress={readPoint}
      >
        <Mapbox.Camera centerCoordinate={coordinate} zoomLevel={14} />
        <Mapbox.PointAnnotation
          id="public-venue-pin"
          coordinate={coordinate}
          draggable
          onDragEnd={readPoint}
        >
          <View
            style={[
              styles.pin,
              {
                backgroundColor: colors.primaryContainer,
                borderColor: colors.surfaceContainerLowest,
              },
            ]}
          />
        </Mapbox.PointAnnotation>
      </Mapbox.MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 190, width: '100%', borderRadius: 18, overflow: 'hidden' },
  pin: {
    width: 20,
    height: 20,
    borderWidth: 3,
    borderRadius: 12,
  },
});
