import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Mapbox from '@rnmapbox/maps';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { mobileEnv } from '../../../shared/config/env';
import { getTextStyle, useTheme } from '../../../shared/theme';
import {
  MAP_3D_BUILDING_COLOR,
  MAP_STYLES,
  PUNE_MAP_BOUNDS,
  resolveMapCategory,
} from '../mapboxStyle';
import { VenueLocationMap as VenueLocationMapFallback, type VenueLocationMapProps } from './VenueLocationMap.web';

if (mobileEnv.mapboxToken) {
  Mapbox.setAccessToken(mobileEnv.mapboxToken);
}

export type { VenueLocationMapProps };

export function VenueLocationMap({
  latitude,
  longitude,
  label,
  categorySlug = 'activity',
  categoryIcon,
  zoomLevel = 15.2,
  height = 228,
  interactive = true,
  testID,
}: VenueLocationMapProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const cameraRef = useRef<Mapbox.Camera>(null);
  const [zoom, setZoom] = useState(zoomLevel);

  useEffect(() => {
    setZoom(zoomLevel);
    cameraRef.current?.setCamera({
      centerCoordinate: [longitude, latitude],
      zoomLevel,
      pitch: 40,
      animationMode: 'easeTo',
      animationDuration: 350,
    });
  }, [latitude, longitude, zoomLevel]);

  if (!mobileEnv.mapboxToken) {
    return (
      <VenueLocationMapFallback
        latitude={latitude}
        longitude={longitude}
        label={label}
        categorySlug={categorySlug}
        categoryIcon={categoryIcon}
        zoomLevel={zoomLevel}
        height={height}
        interactive={interactive}
        testID={testID}
      />
    );
  }

  const resolved = resolveMapCategory(categorySlug);
  const iconName: AppIconName =
    resolved.icon !== 'place'
      ? resolved.icon
      : categoryIcon && (APP_ICON_NAMES as readonly string[]).includes(categoryIcon)
        ? (categoryIcon as AppIconName)
        : 'location_on';

  const recenter = () => {
    setZoom(zoomLevel);
    cameraRef.current?.setCamera({
      centerCoordinate: [longitude, latitude],
      zoomLevel,
      pitch: 40,
      animationMode: 'easeTo',
      animationDuration: 350,
    });
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(11, Math.min(18, zoom + delta));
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
      accessibilityRole="image"
      accessibilityLabel={`Interactive Pune map centered on ${label}`}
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
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={MAP_STYLES.streets}
        scaleBarEnabled={false}
        compassEnabled={false}
        logoEnabled={false}
        attributionEnabled={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        pitchEnabled={interactive}
        rotateEnabled={interactive}
      >
        <Mapbox.Camera
          ref={cameraRef}
          centerCoordinate={[longitude, latitude]}
          zoomLevel={zoomLevel}
          pitch={40}
          minZoomLevel={10}
          maxZoomLevel={18}
          maxBounds={PUNE_MAP_BOUNDS}
        />

        <Mapbox.FillExtrusionLayer
          id={`venue-3d-${testID ?? 'map'}`}
          existing={false}
          sourceID="composite"
          sourceLayerID="building"
          minZoomLevel={14}
          maxZoomLevel={22}
          filter={['==', 'extrude', 'true']}
          style={{
            fillExtrusionColor: MAP_3D_BUILDING_COLOR,
            fillExtrusionHeight: [
              'interpolate',
              ['linear'],
              ['zoom'],
              14,
              0,
              14.5,
              ['get', 'height'],
            ],
            fillExtrusionBase: [
              'interpolate',
              ['linear'],
              ['zoom'],
              14,
              0,
              14.5,
              ['get', 'min_height'],
            ],
            fillExtrusionOpacity: 0.68,
          }}
        />

        <Mapbox.PointAnnotation
          id={`venue-pin-${latitude}-${longitude}`}
          coordinate={[longitude, latitude]}
        >
          <View style={styles.pinOuter}>
            <View
              style={[
                styles.pinHalo,
                { backgroundColor: resolved.color || colors.primary },
              ]}
            />
            <View
              style={[
                styles.pinCircle,
                elevation.level2,
                {
                  backgroundColor: resolved.color || colors.primary,
                  borderColor: colors.onPrimary,
                },
              ]}
            >
              <AppIcon name={iconName} size={20} color={colors.onPrimary} />
            </View>
          </View>
        </Mapbox.PointAnnotation>
      </Mapbox.MapView>

      {interactive ? (
        <View style={styles.controls} pointerEvents="box-none">
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Recenter venue pin"
            onPress={recenter}
            style={({ pressed }) => [
              styles.controlBtn,
              elevation.level2,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
              },
              pressed && styles.pressed,
            ]}
            testID={`${testID ?? 'venue-map'}-recenter`}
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
              accessibilityLabel="Zoom in venue map"
              onPress={() => adjustZoom(1)}
              style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
            >
              <AppIcon name="add" size={18} color={colors.primary} />
            </Pressable>
            <View style={[styles.zoomDivider, { backgroundColor: colors.outlineVariant }]} />
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel="Zoom out venue map"
              onPress={() => adjustZoom(-1)}
              style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
            >
              <AppIcon name="remove" size={18} color={colors.primary} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <View
        pointerEvents="none"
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
  },
  pinOuter: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinHalo: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    opacity: 0.24,
  },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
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
  labelPill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '82%',
  },
  pressed: {
    opacity: 0.78,
  },
});
