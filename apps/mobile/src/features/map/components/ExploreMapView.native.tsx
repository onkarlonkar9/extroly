/**
 * EXTROLY Snapchat-Style Map View (Native Implementation)
 * 
 * This file contains the full Mapbox-powered interactive map with:
 * - Circular category pins with icons and time badges
 * - Bottom sheet preview cards with swipe gestures
 * - Category filter chips
 * - Search area button
 * - Map control panel
 * - Smooth animations and 60fps performance
 */

import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Mapbox from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useTheme, getTextStyle } from '../../../shared/theme';
import { Button } from '../../../shared/components';
import { mobileEnv } from '../../../shared/config/env';
import { useExploreFilterStore } from '../../explore/store/exploreFilterStore';
import { useOwnProfileQuery } from '../../profile/hooks/useProfileQueries';
import { useMapDiscovery, useMapSpontaneous, useMapPreview } from '../hooks/useMapDiscovery';
import type { ExploreFilterValues } from '../../../shared/models/explore';
import type { MapFilterValues, MapPin, MapViewport } from '../api/mapApi';

// Import Snapchat-style components
import { SnapchatStylePin, SnapchatStyleClusterPin } from './SnapchatStylePin';
import { SpontaneousMarker } from './SpontaneousMarker';
import { SnapMapPreviewCard } from './SnapMapPreviewCard';
import { MapCategoryChips, type MapCategoryChip } from './MapCategoryChips';
import { SearchAreaButton } from './SearchAreaButton';
import { MapControlPanel } from './MapControlPanel';
import { SpontaneousUserSheet } from '../../spontaneous/components/SpontaneousUserSheet';

// Map configuration
import {
  EXTROLY_MAP_STYLE,
  getMapCategoryColor,
  PUNE_MAP_BOUNDS,
  PUNE_MAP_CENTER,
} from '../mapboxStyle';

// Initialize Mapbox
if (mobileEnv.mapboxToken) {
  Mapbox.setAccessToken(mobileEnv.mapboxToken);
}

// Constants
const MAP_MIN_LAT = 18;
const MAP_MAX_LAT = 19;
const MAP_MIN_LNG = 73;
const MAP_MAX_LNG = 74.5;

// Category configuration for filter chips
const CATEGORY_CHIPS: MapCategoryChip[] = [
  { slug: 'sports', label: 'Sports', icon: 'sports_soccer', color: getMapCategoryColor('sports') },
  {
    slug: 'food-dining',
    label: 'Food',
    icon: 'restaurant',
    color: getMapCategoryColor('food-dining'),
  },
  {
    slug: 'arts-crafts',
    label: 'Arts',
    icon: 'palette',
    color: getMapCategoryColor('arts-crafts'),
  },
  {
    slug: 'outdoor-adventure',
    label: 'Outdoors',
    icon: 'landscape',
    color: getMapCategoryColor('outdoor-adventure'),
  },
  {
    slug: 'social-games',
    label: 'Social',
    icon: 'casino',
    color: getMapCategoryColor('social-games'),
  },
  {
    slug: 'learning-skills',
    label: 'Learning',
    icon: 'menu_book',
    color: getMapCategoryColor('learning-skills'),
  },
  {
    slug: 'wellness',
    label: 'Wellness',
    icon: 'self_improvement',
    color: getMapCategoryColor('wellness'),
  },
];

// Helper functions
function roundCoordinate(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function boundedCoordinate(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distanceMeters(from: [number, number], to: [number, number]): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const [fromLng, fromLat] = from;
  const [toLng, toLat] = to;
  const latitudeDelta = radians(toLat - fromLat);
  const longitudeDelta = radians(toLng - fromLng);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(fromLat)) * Math.cos(radians(toLat)) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatTimeLabel(startTime: string): string {
  const now = new Date();
  const start = new Date(startTime);
  const diffMs = start.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  
  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }
  if (diffHours < 24) {
    return `${diffHours}h`;
  }
  if (diffHours < 48) {
    return 'Tomorrow';
  }
  return 'Soon';
}

function toMapFilters(filters: ExploreFilterValues): MapFilterValues {
  return {
    q: filters.q,
    categorySlug: filters.categorySlug,
    dateWindow: filters.dateWindow,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    costType: filters.costType,
    vibe: filters.vibe,
    matchInterests: filters.matchInterests,
  };
}

function getViewport(bounds: { ne: number[]; sw: number[] }, zoom: number): MapViewport | null {
  const east = roundCoordinate(boundedCoordinate(bounds.ne[0] ?? 0, MAP_MIN_LNG, MAP_MAX_LNG));
  const west = roundCoordinate(boundedCoordinate(bounds.sw[0] ?? 0, MAP_MIN_LNG, MAP_MAX_LNG));
  const north = roundCoordinate(boundedCoordinate(bounds.ne[1] ?? 0, MAP_MIN_LAT, MAP_MAX_LAT));
  const south = roundCoordinate(boundedCoordinate(bounds.sw[1] ?? 0, MAP_MIN_LAT, MAP_MAX_LAT));
  if (east <= west || north <= south) return null;
  return { north, south, east, west, zoom: Math.round(zoom * 10) / 10 };
}

export interface ExploreMapViewProps {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
}

export default function ExploreMapView({
  filters,
  isActive,
  onSwitchToList,
}: ExploreMapViewProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);
  
  // Queries
  const profile = useOwnProfileQuery();
  
  // Map state
  const mapCamera = useExploreFilterStore((state) => state.mapCamera);
  const selectedActivityId = useExploreFilterStore((state) => state.selectedMapActivityId);
  const setSelectedActivityId = useExploreFilterStore((state) => state.setSelectedMapActivityId);
  const [selectedSpontaneousUserId, setSelectedSpontaneousUserId] = useState<string | null>(null);
  
  // Refs
  const cameraRef = useRef<Mapbox.Camera>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSearchRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  
  // Local state
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [currentZoom, setCurrentZoom] = useState(13.5);
  const [searchAreaVisible, setSearchAreaVisible] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const mapUnavailable = !mobileEnv.mapboxToken;
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [followUserLocation, setFollowUserLocation] = useState(false);
  
  // Data queries
  const mapFilters = useMemo(() => toMapFilters(filters), [filters]);
  const discoveryQuery = useMapDiscovery(viewport, mapFilters, isActive && isFocused && !mapUnavailable);
  const spontaneousQuery = useMapSpontaneous(viewport, isActive && isFocused && !mapUnavailable);
  const previewQuery = useMapPreview(selectedActivityId, isActive && isFocused && !mapUnavailable);
  
  const result = discoveryQuery.data;
  const pins = result?.mode === 'PINS' ? result.items : [];
  const clusters = result?.mode === 'CLUSTERS' ? result.items : [];
  const spontaneousUsers = spontaneousQuery.data?.items || [];
  const selectedSpontaneousUser =
    spontaneousUsers.find((user) => user.userId === selectedSpontaneousUserId) ?? null;
  
  // Initial map position with safety checks
  const neighborhood = profile.data?.neighborhood;
  const initialCenter: [number, number] = useMemo(() => {
    // Try mapCamera first
    if (mapCamera?.center && Array.isArray(mapCamera.center) && 
        typeof mapCamera.center[0] === 'number' && typeof mapCamera.center[1] === 'number') {
      return mapCamera.center as [number, number];
    }
    // Try neighborhood
    if (neighborhood && 
        typeof neighborhood.centroidLng === 'number' && 
        typeof neighborhood.centroidLat === 'number') {
      return [neighborhood.centroidLng, neighborhood.centroidLat];
    }
    // Fallback to Pune center
    return PUNE_MAP_CENTER;
  }, [mapCamera?.center, neighborhood]);
  
  const initialZoom = (typeof mapCamera?.zoom === 'number' && mapCamera.zoom > 0) 
    ? mapCamera.zoom 
    : 13.5;
  
  // Focus handling
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  
  // Map idle handler
  const handleMapIdle = useCallback(
    (event: {
      properties?: {
        center?: number[];
        bounds?: { ne: number[]; sw: number[] };
        zoom?: number;
      };
    }) => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);

      idleTimerRef.current = setTimeout(() => {
        const rawCenter = event.properties?.center;
        const rawBounds = event.properties?.bounds;
        const zoom = event.properties?.zoom || currentZoom;

        const cLng = rawCenter?.[0];
        const cLat = rawCenter?.[1];
        const neLng = rawBounds?.ne?.[0];
        const neLat = rawBounds?.ne?.[1];
        const swLng = rawBounds?.sw?.[0];
        const swLat = rawBounds?.sw?.[1];
        if (
          cLng === undefined ||
          cLat === undefined ||
          neLng === undefined ||
          neLat === undefined ||
          swLng === undefined ||
          swLat === undefined
        ) {
          return;
        }

        const center: [number, number] = [cLng, cLat];
        setCurrentZoom(zoom);

        const newViewport = getViewport({ ne: [neLng, neLat], sw: [swLng, swLat] }, zoom);
        if (!newViewport) return;

        const prevSearch = lastSearchRef.current;
        if (!prevSearch) {
          lastSearchRef.current = { center, zoom };
          setViewport(newViewport);
          return;
        }

        const movedMeters = distanceMeters(prevSearch.center, center);
        const zoomChanged = Math.abs(prevSearch.zoom - zoom) >= 0.7;

        setSearchAreaVisible(movedMeters > 1500 || zoomChanged);
      }, 350);
    },
    [currentZoom],
  );
  
  // Handle search this area
  const handleSearchArea = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera || !viewport) return;
    
    lastSearchRef.current = { 
      center: [(viewport.east + viewport.west) / 2, (viewport.north + viewport.south) / 2],
      zoom: currentZoom 
    };
    setViewport(viewport);
    setSearchAreaVisible(false);
  }, [viewport, currentZoom]);
  
  // Handle pin tap
  const handlePinTap = useCallback((pin: MapPin) => {
    setSelectedActivityId(pin.activityId);
  }, [setSelectedActivityId]);
  
  // Handle recenter
  const handleRecenter = useCallback(() => {
    cameraRef.current?.setCamera({
      centerCoordinate: PUNE_MAP_CENTER,
      zoomLevel: 11.8,
      animationMode: 'easeTo',
      animationDuration: 350,
    });
  }, []);
  
  // Handle current location
  const handleCurrentLocation = useCallback(async () => {
    setLocationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setToastMessage('Location permission denied');
        return;
      }
      
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      const coords: [number, number] = [position.coords.longitude, position.coords.latitude];
      setUserLocation(coords);
      setFollowUserLocation(true);
      
      cameraRef.current?.setCamera({
        centerCoordinate: coords,
        zoomLevel: 14,
        animationMode: 'easeTo',
        animationDuration: 450,
      });
    } catch {
      setToastMessage('Could not get location');
    } finally {
      setLocationBusy(false);
    }
  }, []);
  
  // Start location tracking when map is active
  useEffect(() => {
    if (!isActive || !isFocused) return;
    
    let locationSubscription: Location.LocationSubscription | null = null;
    
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return;
      
      try {
        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 5000, // Update every 5 seconds
            distanceInterval: 10, // Or when moved 10 meters
          },
          (location) => {
            const coords: [number, number] = [location.coords.longitude, location.coords.latitude];
            setUserLocation(coords);
            
            // If following mode, update camera
            if (followUserLocation) {
              cameraRef.current?.setCamera({
                centerCoordinate: coords,
                animationMode: 'easeTo',
                animationDuration: 300,
              });
            }
          }
        );
      } catch (error) {
        console.warn('Failed to start location tracking:', error);
      }
    })();
    
    return () => {
      locationSubscription?.remove();
    };
  }, [isActive, isFocused, followUserLocation]);
  
  // Handle category toggle
  const handleCategoryToggle = useCallback((categorySlug: string | null) => {
    // Update the filter in the explore filter store
    const setFilter = useExploreFilterStore.getState().setFilter;
    const currentCategorySlug = useExploreFilterStore.getState().categorySlug;
    
    setFilter(
      'categorySlug',
      currentCategorySlug === categorySlug ? undefined : (categorySlug ?? undefined),
    );
  }, []);
  
  // Handle quick join
  const handleQuickJoin = useCallback(() => {
    if (!selectedActivityId) return;
    console.log('Quick join:', selectedActivityId);
    // Implement join logic here
  }, [selectedActivityId]);
  
  // Handle view full
  const handleViewFull = useCallback(() => {
    if (!selectedActivityId) return;
    router.push(`/activities/${selectedActivityId}` as Href);
  }, [selectedActivityId, router]);
  
  // Handle dismiss preview
  const handleDismissPreview = useCallback(() => {
    setSelectedActivityId(null);
  }, [setSelectedActivityId]);
  
  // Map unavailable state
  if (!mobileEnv.mapboxToken || mapUnavailable) {
    return (
      <View style={[styles.unavailable, { backgroundColor: colors.background }]}>
        <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
          Map Unavailable
        </Text>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant, marginTop: 12 }]}>
          Mapbox token is not configured. Please add your token to continue.
        </Text>
        <Button label="Back to List" onPress={onSwitchToList} style={{ marginTop: 24 }} />
      </View>
    );
  }
  
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={EXTROLY_MAP_STYLE}
        onMapIdle={handleMapIdle}
        compassEnabled={false}
        compassViewPosition={3}
        compassViewMargins={{ x: 16, y: 100 }}
        pitchEnabled={true}
        rotateEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        logoEnabled={false}
        attributionEnabled={false}
      >
        <Mapbox.Camera
          ref={cameraRef}
          centerCoordinate={initialCenter}
          zoomLevel={initialZoom}
          pitch={45}
          minZoomLevel={10}
          maxZoomLevel={18}
          maxBounds={PUNE_MAP_BOUNDS}
        />
        
        {/* Activity pins */}
        {pins.map((pin) => (
          <Mapbox.PointAnnotation
            key={pin.activityId}
            id={`pin-${pin.activityId}`}
            coordinate={[pin.venueLng, pin.venueLat]}
            onSelected={() => handlePinTap(pin)}
          >
            <SnapchatStylePin
              categorySlug={pin.pinBadge || 'activity'}
              categoryColor={colors.primaryContainer}
              categoryIcon="place"
              timeLabel={formatTimeLabel(pin.startTime)}
              isUrgent={pin.isUrgent}
              spotsLeft={pin.spotsLeft}
              totalSpots={8}
            />
          </Mapbox.PointAnnotation>
        ))}
        
        {/* Cluster markers */}
        {clusters.map((cluster) => (
          <Mapbox.PointAnnotation
            key={cluster.clusterId}
            id={`cluster-${cluster.clusterId}`}
            coordinate={[cluster.centerLng, cluster.centerLat]}
            onSelected={() => {
              // Zoom into cluster bounds
              cameraRef.current?.fitBounds(
                [cluster.expansionBounds.west, cluster.expansionBounds.south],
                [cluster.expansionBounds.east, cluster.expansionBounds.north],
                [50, 50, 50, 50], // padding
                500 // animation duration
              );
            }}
          >
            <SnapchatStyleClusterPin
              count={cluster.count}
              categoryMix={[]} // Could be enhanced with category info from backend
            />
          </Mapbox.PointAnnotation>
        ))}
        
        {/* Spontaneous user markers */}
        {spontaneousUsers.map((user) => (
          <Mapbox.PointAnnotation
            key={user.userId}
            id={`spontaneous-${user.userId}`}
            coordinate={[user.lng, user.lat]}
            onSelected={() => setSelectedSpontaneousUserId(user.userId)}
          >
            <SpontaneousMarker
              user={user}
              selected={selectedSpontaneousUserId === user.userId}
              onPress={() => setSelectedSpontaneousUserId(user.userId)}
            />
          </Mapbox.PointAnnotation>
        ))}
        
        {/* User location marker */}
        {userLocation && (
          <Mapbox.PointAnnotation
            id="user-location"
            coordinate={userLocation}
          >
            <View
              style={[
                styles.userLocationMarker,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.onPrimary,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={[styles.userLocationDot, { backgroundColor: colors.onPrimary }]} />
            </View>
          </Mapbox.PointAnnotation>
        )}
      </Mapbox.MapView>
      
      {/* Search area button */}
      <SearchAreaButton
        visible={searchAreaVisible}
        loading={discoveryQuery.isFetching}
        onPress={handleSearchArea}
        topInset={insets.top}
      />
      
      {/* Map control panel */}
      <MapControlPanel
        onRecenter={handleRecenter}
        onCurrentLocation={handleCurrentLocation}
        locationLoading={locationBusy}
        followMode={followUserLocation}
        onToggleFollow={() => setFollowUserLocation(!followUserLocation)}
        bottomInset={insets.bottom}
      />
      
      {/* Category chips */}
      <MapCategoryChips
        categories={CATEGORY_CHIPS}
        selectedCategories={filters.categorySlug ? [filters.categorySlug] : []}
        onToggleCategory={handleCategoryToggle}
        topInset={insets.top}
      />
      
      {/* Preview card */}
      {previewQuery.data && (
        <SnapMapPreviewCard
          activity={previewQuery.data}
          onQuickJoin={handleQuickJoin}
          onViewFull={handleViewFull}
          onDismiss={handleDismissPreview}
          visible={!!selectedActivityId}
          bottomInset={insets.bottom}
        />
      )}
      
      {/* Toast */}
      {toastMessage && (
        <View style={[styles.toast, { backgroundColor: colors.surfaceVariant }]}>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {toastMessage}
          </Text>
        </View>
      )}
      
      {/* Spontaneous User Sheet */}
      <SpontaneousUserSheet
        user={selectedSpontaneousUser}
        visible={selectedSpontaneousUserId !== null}
        onClose={() => setSelectedSpontaneousUserId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  unavailable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  toast: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  userLocationMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  userLocationDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
