import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Mapbox from '@rnmapbox/maps';
import { AppIcon } from '../../../shared/components';
import { mobileEnv } from '../../../shared/config/env';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { MAP_STYLES, PUNE_MAP_BOUNDS } from '../../map/mapboxStyle';
import { VenuePinPickerMapFallback } from './VenuePinPickerMapFallback';

if (mobileEnv.mapboxToken) {
  Mapbox.setAccessToken(mobileEnv.mapboxToken);
}

function clampPuneCoordinate(latitude: number, longitude: number): [number, number] {
  const lat = Math.max(18.35, Math.min(18.75, latitude));
  const lng = Math.max(73.65, Math.min(74.1, longitude));
  return [Math.round(lat * 100_000) / 100_000, Math.round(lng * 100_000) / 100_000];
}

function extractPointCoordinates(feature: unknown): [number, number] | null {
  if (!feature || typeof feature !== 'object') return null;
  const geom = (feature as { geometry?: { coordinates?: unknown } }).geometry;
  if (!geom || !Array.isArray(geom.coordinates) || geom.coordinates.length < 2) return null;
  const lng = Number(geom.coordinates[0]);
  const lat = Number(geom.coordinates[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return clampPuneCoordinate(lat, lng);
}

export function VenuePinPickerMap({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number) => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const cameraRef = useRef<Mapbox.Camera>(null);
  const [zoom, setZoom] = useState(14.8);

  if (!mobileEnv.mapboxToken) {
    return (
      <VenuePinPickerMapFallback latitude={latitude} longitude={longitude} onChange={onChange} />
    );
  }

  const updateCoordinate = (feature: unknown) => {
    const coords = extractPointCoordinates(feature);
    if (!coords) return;
    onChange(coords[0], coords[1]);
  };

  const recenterPin = () => {
    setZoom(14.8);
    cameraRef.current?.setCamera({
      centerCoordinate: [longitude, latitude],
      zoomLevel: 14.8,
      animationMode: 'easeTo',
      animationDuration: 300,
    });
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(10.5, Math.min(18, zoom + delta));
    setZoom(next);
    cameraRef.current?.setCamera({
      zoomLevel: next,
      animationMode: 'easeTo',
      animationDuration: 220,
    });
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Interactive Pune Mapbox picker. Tap the map or drag the pin to place your public venue."
      style={[
        styles.container,
        {
          borderRadius: radii.xl,
          borderColor: colors.outlineVariant,
          backgroundColor: colors.surfaceContainerLow,
        },
      ]}
      testID="venue-pin-map-native"
    >
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={MAP_STYLES.streets}
        onPress={updateCoordinate}
        scaleBarEnabled={false}
        compassEnabled={false}
        logoEnabled={false}
        attributionEnabled={false}
      >
        <Mapbox.Camera
          ref={cameraRef}
          centerCoordinate={[longitude, latitude]}
          zoomLevel={14.8}
          minZoomLevel={10}
          maxZoomLevel={18}
          maxBounds={PUNE_MAP_BOUNDS}
        />
        <Mapbox.PointAnnotation
          id="venue-picker-pin"
          coordinate={[longitude, latitude]}
          draggable
          onDragEnd={updateCoordinate}
        >
          <View
            style={[
              styles.pinCircle,
              elevation.level2,
              {
                backgroundColor: colors.primaryContainer,
                borderColor: colors.onPrimary,
              },
            ]}
          >
            <AppIcon name="location_on" size={20} color={colors.onPrimary} filled />
          </View>
        </Mapbox.PointAnnotation>
      </Mapbox.MapView>

      <View
        pointerEvents="none"
        style={[
          styles.hintPill,
          elevation.level1,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderColor: colors.outlineVariant,
            borderRadius: radii.full,
          },
        ]}
      >
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}>
          Tap or drag pin
        </Text>
      </View>

      <View style={styles.controls} pointerEvents="box-none">
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel="Recenter venue pin"
          onPress={recenterPin}
          style={({ pressed }) => [
            styles.controlBtn,
            elevation.level2,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
            },
            pressed && styles.pressed,
          ]}
        >
          <AppIcon name="my_location" size={18} color={colors.primary} />
        </Pressable>
        <View
          style={[
            styles.zoomCapsule,
            elevation.level2,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
            onPress={() => adjustZoom(1)}
            style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
          >
            <AppIcon name="add" size={18} color={colors.primary} />
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: colors.outlineVariant }]} />
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
            onPress={() => adjustZoom(-1)}
            style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
          >
            <AppIcon name="remove" size={18} color={colors.primary} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 260,
    width: '100%',
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  controls: {
    position: 'absolute',
    top: 10,
    right: 10,
    gap: 6,
    alignItems: 'center',
  },
  controlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomCapsule: {
    width: 36,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  zoomHalf: {
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  pressed: {
    opacity: 0.78,
  },
});
