/**
 * EXTROLY Snapchat-Style Map View (Native Mapbox Implementation)
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Mapbox from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { isApiClientError } from '../../../shared/api/types';
import { Button } from '../../../shared/components';
import { mobileEnv } from '../../../shared/config/env';
import type { ExploreFilterValues } from '../../../shared/models/explore';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { RequestJoinSheet } from '../../activities/components/RequestJoinSheet';
import { SafetyChecklistSheet } from '../../activities/components/SafetyChecklistSheet';
import { useJoinActivityMutation } from '../../activities/hooks/useActivityDetail';
import { useExploreFilterStore } from '../../explore/store/exploreFilterStore';
import { useOwnProfileQuery } from '../../profile/hooks/useProfileQueries';
import { SpontaneousUserSheet } from '../../spontaneous';
import {
  useDeactivateSpontaneousMutation,
  useSpontaneousFeedQuery,
} from '../../social/hooks/usePhase23';
import type {
  ActivityPreview,
  MapFilterValues,
  MapPin,
  MapServerCluster,
  MapSpontaneousUser,
  MapViewport,
} from '../api/mapApi';
import { useMapDiscovery, useMapPreview, useMapSpontaneous } from '../hooks/useMapDiscovery';
import {
  CANONICAL_MAP_CATEGORIES,
  getMapCategoryColor,
  MAP_3D_BUILDING_COLOR,
  MAP_HEATMAP_STOPS,
  MAP_STYLES,
  PUNE_MAP_BOUNDS,
  PUNE_MAP_CENTER,
  type MapStyleKey,
} from '../mapboxStyle';
import { ClusterListSheet, type ClusterListEntry } from './ClusterListSheet';
import { MapCategoryChips } from './MapCategoryChips';
import { MapControlPanel } from './MapControlPanel';
import { MapEmptyOverlay } from './MapEmptyOverlay';
import { MapLayerSheet } from './MapLayerSheet';
import { MapLiveDock } from './MapLiveDock';
import { SearchAreaButton } from './SearchAreaButton';
import { SnapMapPreviewCard } from './SnapMapPreviewCard';
import { SnapchatStyleClusterPin, SnapchatStylePin } from './SnapchatStylePin';
import { SpontaneousMarker } from './SpontaneousMarker';

if (mobileEnv.mapboxToken) {
  Mapbox.setAccessToken(mobileEnv.mapboxToken);
}

const MAP_MIN_LAT = 18;
const MAP_MAX_LAT = 19;
const MAP_MIN_LNG = 73;
const MAP_MAX_LNG = 74.5;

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
  const diffMinutes = Math.max(0, Math.floor(diffMs / (1000 * 60)));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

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

function buildInitialViewport(center: [number, number], zoom: number): MapViewport {
  const scale = 2 ** (13 - zoom);
  const halfLat = Math.max(0.015, Math.min(0.25, 0.045 * scale));
  const halfLng = Math.max(0.015, Math.min(0.3, 0.055 * scale));
  const south = roundCoordinate(boundedCoordinate(center[1] - halfLat, MAP_MIN_LAT, MAP_MAX_LAT - 0.02));
  const north = roundCoordinate(boundedCoordinate(center[1] + halfLat, south + 0.02, MAP_MAX_LAT));
  const west = roundCoordinate(boundedCoordinate(center[0] - halfLng, MAP_MIN_LNG, MAP_MAX_LNG - 0.02));
  const east = roundCoordinate(boundedCoordinate(center[0] + halfLng, west + 0.02, MAP_MAX_LNG));
  return { north, south, east, west, zoom: Math.round(zoom * 10) / 10 };
}

export interface ExploreMapViewProps {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
  onOpenSearch?: () => void;
  hasSearchQuery?: boolean;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
}

export default function ExploreMapView({
  filters,
  isActive,
  onSwitchToList,
  onOpenSearch,
  hasSearchQuery = false,
  onOpenFilters,
  activeFilterCount = 0,
}: ExploreMapViewProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const offline = useNetworkStore(selectIsOffline);
  const [isFocused, setIsFocused] = useState(true);

  const profile = useOwnProfileQuery();
  const spontaneousFeedQuery = useSpontaneousFeedQuery();
  const mySpontaneous = spontaneousFeedQuery.data?.mine ?? null;
  const deactivateSpontaneous = useDeactivateSpontaneousMutation();

  const mapCamera = useExploreFilterStore((state) => state.mapCamera);
  const selectedActivityId = useExploreFilterStore((state) => state.selectedMapActivityId);
  const setSelectedActivityId = useExploreFilterStore((state) => state.setSelectedMapActivityId);
  const setMapCamera = useExploreFilterStore((state) => state.setMapCamera);
  const resetFilters = useExploreFilterStore((state) => state.resetFilters);

  const [selectedSpontaneousUserId, setSelectedSpontaneousUserId] = useState<string | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyleKey>('streets');
  const [heatmapEnabled, setHeatmapEnabled] = useState(true);
  const [liveFriendsEnabled, setLiveFriendsEnabled] = useState(true);
  const [layersSheetVisible, setLayersSheetVisible] = useState(false);
  const [clusterListVisible, setClusterListVisible] = useState(false);
  const [safetySheetVisible, setSafetySheetVisible] = useState(false);
  const [requestSheetVisible, setRequestSheetVisible] = useState(false);

  const cameraRef = useRef<Mapbox.Camera>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSearchRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const userPanningRef = useRef(false);

  const [viewport, setViewport] = useState<MapViewport | null>(() =>
    buildInitialViewport(PUNE_MAP_CENTER, 12.2),
  );
  const [pendingViewport, setPendingViewport] = useState<MapViewport | null>(null);
  const [currentZoom, setCurrentZoom] = useState(12.2);
  const [searchAreaVisible, setSearchAreaVisible] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [cachedPreview, setCachedPreview] = useState<ActivityPreview | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [followUserLocation, setFollowUserLocation] = useState(false);

  const mapUnavailable = !mobileEnv.mapboxToken;
  const mapFilters = useMemo(() => toMapFilters(filters), [filters]);
  const discoveryQuery = useMapDiscovery(viewport, mapFilters, isActive && isFocused && !mapUnavailable);
  const spontaneousQuery = useMapSpontaneous(
    viewport,
    isActive && isFocused && liveFriendsEnabled && !mapUnavailable,
  );
  const previewQuery = useMapPreview(selectedActivityId, isActive && isFocused && !mapUnavailable);
  const joinMutation = useJoinActivityMutation(selectedActivityId ?? '');

  useEffect(() => {
    if (previewQuery.data) {
      setCachedPreview(previewQuery.data);
    }
  }, [previewQuery.data]);

  const result = discoveryQuery.data;
  const pins: MapPin[] = useMemo(
    () => (result?.mode === 'PINS' ? result.items : []),
    [result],
  );
  const clusters: MapServerCluster[] = useMemo(
    () => (result?.mode === 'CLUSTERS' ? result.items : []),
    [result],
  );
  const spontaneousUsers: MapSpontaneousUser[] = useMemo(
    () => (liveFriendsEnabled ? spontaneousQuery.data?.items ?? [] : []),
    [liveFriendsEnabled, spontaneousQuery.data?.items],
  );
  const selectedSpontaneousUser =
    spontaneousUsers.find((user) => user.userId === selectedSpontaneousUserId) ?? null;

  const heatGeoJson = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    const features: Array<GeoJSON.Feature<GeoJSON.Point>> = [];
    for (const pin of pins) {
      features.push({
        type: 'Feature',
        id: pin.activityId,
        properties: { weight: Math.max(1, pin.joinedCount + 1) },
        geometry: { type: 'Point', coordinates: [pin.venueLng, pin.venueLat] },
      });
    }
    for (const cluster of clusters) {
      features.push({
        type: 'Feature',
        id: cluster.clusterId,
        properties: { weight: Math.min(20, Math.max(2, cluster.count)) },
        geometry: { type: 'Point', coordinates: [cluster.centerLng, cluster.centerLat] },
      });
    }
    return { type: 'FeatureCollection', features };
  }, [pins, clusters]);

  const neighborhood = profile.data?.neighborhood;
  const initialCenter: [number, number] = useMemo(() => {
    if (
      mapCamera?.center &&
      Array.isArray(mapCamera.center) &&
      typeof mapCamera.center[0] === 'number' &&
      typeof mapCamera.center[1] === 'number'
    ) {
      return mapCamera.center;
    }
    if (
      neighborhood &&
      typeof neighborhood.centroidLng === 'number' &&
      typeof neighborhood.centroidLat === 'number'
    ) {
      return [neighborhood.centroidLng, neighborhood.centroidLat];
    }
    return PUNE_MAP_CENTER;
  }, [mapCamera?.center, neighborhood]);

  const initialZoom =
    typeof mapCamera?.zoom === 'number' && mapCamera.zoom > 0 ? mapCamera.zoom : 12.2;

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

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
        const zoom = event.properties?.zoom ?? currentZoom;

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
        setMapCamera({ center, zoom });

        const nextViewport = getViewport({ ne: [neLng, neLat], sw: [swLng, swLat] }, zoom);
        if (!nextViewport) return;

        const prevSearch = lastSearchRef.current;
        if (!prevSearch || !userPanningRef.current) {
          lastSearchRef.current = { center, zoom };
          setViewport(nextViewport);
          setPendingViewport(null);
          setSearchAreaVisible(false);
          return;
        }

        const movedMeters = distanceMeters(prevSearch.center, center);
        const zoomChanged = Math.abs(prevSearch.zoom - zoom) >= 0.7;
        setPendingViewport(nextViewport);
        setSearchAreaVisible(movedMeters > 1200 || zoomChanged);
      }, 260);
    },
    [currentZoom, setMapCamera],
  );

  const handleSearchArea = useCallback(() => {
    const targetViewport = pendingViewport ?? viewport;
    if (!targetViewport) return;

    userPanningRef.current = false;
    lastSearchRef.current = {
      center: [
        (targetViewport.east + targetViewport.west) / 2,
        (targetViewport.north + targetViewport.south) / 2,
      ],
      zoom: targetViewport.zoom,
    };
    setViewport(targetViewport);
    setPendingViewport(null);
    setSearchAreaVisible(false);
  }, [pendingViewport, viewport]);

  const handlePinTap = useCallback(
    (pin: MapPin) => {
      setSelectedSpontaneousUserId(null);
      setSelectedActivityId(pin.activityId);
      cameraRef.current?.setCamera({
        centerCoordinate: [pin.venueLng, pin.venueLat],
        animationMode: 'easeTo',
        animationDuration: 320,
      });
    },
    [setSelectedActivityId],
  );

  const handleClusterPress = useCallback(
    (cluster: MapServerCluster) => {
      userPanningRef.current = false;
      const spanLng = Math.abs(cluster.expansionBounds.east - cluster.expansionBounds.west);
      const spanLat = Math.abs(cluster.expansionBounds.north - cluster.expansionBounds.south);
      if (currentZoom >= 14.5 || (spanLng < 0.002 && spanLat < 0.002)) {
        cameraRef.current?.setCamera({
          centerCoordinate: [cluster.centerLng, cluster.centerLat],
          zoomLevel: Math.min(16, currentZoom + 1.5),
          animationMode: 'easeTo',
          animationDuration: 380,
        });
        return;
      }

      cameraRef.current?.fitBounds(
        [cluster.expansionBounds.west, cluster.expansionBounds.south],
        [cluster.expansionBounds.east, cluster.expansionBounds.north],
        [64, 48, 120, 48],
        480,
      );
    },
    [currentZoom],
  );

  const handleRecenter = useCallback(() => {
    userPanningRef.current = false;
    setFollowUserLocation(false);
    cameraRef.current?.setCamera({
      centerCoordinate: PUNE_MAP_CENTER,
      zoomLevel: 11.8,
      pitch: 45,
      animationMode: 'easeTo',
      animationDuration: 420,
    });
  }, []);

  const handleZoomDelta = useCallback(
    (delta: number) => {
      userPanningRef.current = false;
      const nextZoom = Math.max(10, Math.min(17.5, currentZoom + delta));
      cameraRef.current?.setCamera({
        zoomLevel: nextZoom,
        animationMode: 'easeTo',
        animationDuration: 240,
      });
    },
    [currentZoom],
  );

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
      userPanningRef.current = false;
      setUserLocation(coords);
      setFollowUserLocation(true);

      cameraRef.current?.setCamera({
        centerCoordinate: coords,
        zoomLevel: 14.2,
        animationMode: 'easeTo',
        animationDuration: 450,
      });
    } catch {
      setToastMessage('Could not determine location');
    } finally {
      setLocationBusy(false);
    }
  }, []);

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
            timeInterval: 5000,
            distanceInterval: 10,
          },
          (location) => {
            const coords: [number, number] = [location.coords.longitude, location.coords.latitude];
            setUserLocation(coords);

            if (followUserLocation) {
              cameraRef.current?.setCamera({
                centerCoordinate: coords,
                animationMode: 'easeTo',
                animationDuration: 300,
              });
            }
          },
        );
      } catch (error) {
        console.warn('Failed to start location tracking:', error);
      }
    })();

    return () => {
      locationSubscription?.remove();
    };
  }, [isActive, isFocused, followUserLocation]);

  const handleCategoryToggle = useCallback((categorySlug: string | null) => {
    const store = useExploreFilterStore.getState();
    store.setFilter(
      'categorySlug',
      store.categorySlug === categorySlug ? undefined : (categorySlug ?? undefined),
    );
  }, []);

  const executeJoin = useCallback(
    async (introNote?: string) => {
      if (!selectedActivityId) return;
      try {
        const joinResult = await joinMutation.mutateAsync(introNote ? { introNote } : {});
        setSafetySheetVisible(false);
        setRequestSheetVisible(false);
        await Promise.all([discoveryQuery.refetch(), previewQuery.refetch()]);
        setToastMessage(
          joinResult.outcome === 'JOINED'
            ? 'Seat confirmed! Group chat is ready.'
            : 'Request sent to the host.',
        );
      } catch (error) {
        setSafetySheetVisible(false);
        setRequestSheetVisible(false);
        setToastMessage(
          isApiClientError(error)
            ? error.message
            : 'Could not update your spot. Open full details to retry.',
        );
      }
    },
    [discoveryQuery, joinMutation, previewQuery, selectedActivityId],
  );

  const handleQuickJoin = useCallback(() => {
    if (!selectedActivityId || !previewQuery.data) return;
    if (offline) {
      setToastMessage("You're offline. Reconnect to join plans.");
      return;
    }
    if (previewQuery.data.spotsLeft <= 0) {
      router.push(`/activities/${selectedActivityId}` as Href);
      return;
    }
    if (previewQuery.data.joinMode === 'APPROVAL_REQUIRED') {
      setRequestSheetVisible(true);
      return;
    }
    const lifetimeJoins = profile.data?.stats.lifetimeJoinsCount ?? 0;
    if (lifetimeJoins < 3) {
      setSafetySheetVisible(true);
      return;
    }
    void executeJoin();
  }, [
    executeJoin,
    offline,
    previewQuery.data,
    profile.data?.stats.lifetimeJoinsCount,
    router,
    selectedActivityId,
  ]);

  const handleOpenChat = useCallback(() => {
    if (previewQuery.data?.conversationId) {
      router.push(`/chat/${previewQuery.data.conversationId}` as Href);
      return;
    }
    if (selectedActivityId) {
      router.push(`/activities/${selectedActivityId}` as Href);
    }
  }, [previewQuery.data?.conversationId, router, selectedActivityId]);

  const handleViewFull = useCallback(() => {
    if (!selectedActivityId) return;
    router.push(`/activities/${selectedActivityId}` as Href);
  }, [selectedActivityId, router]);

  const handleDismissPreview = useCallback(() => {
    setSelectedActivityId(null);
  }, [setSelectedActivityId]);

  const handleOpenImFreeNow = useCallback(() => {
    setLayersSheetVisible(false);
    router.push('/spontaneous' as Href);
  }, [router]);

  const handleToggleGhostMode = useCallback(async () => {
    if (offline) {
      setToastMessage("You're offline. Connect to update Free Now status.");
      return;
    }
    if (mySpontaneous) {
      try {
        await deactivateSpontaneous.mutateAsync();
        setToastMessage('Ghost Mode enabled. You are hidden from the map.');
      } catch {
        setToastMessage('Could not update Ghost Mode right now.');
      }
    } else {
      handleOpenImFreeNow();
    }
  }, [deactivateSpontaneous, handleOpenImFreeNow, mySpontaneous, offline]);

  const handleSelectLiveUser = useCallback((user: MapSpontaneousUser) => {
    setSelectedActivityId(null);
    setSelectedSpontaneousUserId(user.userId);
    cameraRef.current?.setCamera({
      centerCoordinate: [user.lng, user.lat],
      zoomLevel: 14.5,
      animationMode: 'easeTo',
      animationDuration: 360,
    });
  }, [setSelectedActivityId]);

  const handleZoomOutEmpty = useCallback(() => {
    userPanningRef.current = false;
    resetFilters();
    cameraRef.current?.setCamera({
      centerCoordinate: PUNE_MAP_CENTER,
      zoomLevel: 11.6,
      animationMode: 'easeTo',
      animationDuration: 420,
    });
  }, [resetFilters]);

  const handleCreatePlanHere = useCallback(() => {
    const centerLat = viewport
      ? ((viewport.north + viewport.south) / 2).toFixed(5)
      : String(PUNE_MAP_CENTER[1]);
    const centerLng = viewport
      ? ((viewport.east + viewport.west) / 2).toFixed(5)
      : String(PUNE_MAP_CENTER[0]);
    const params = new URLSearchParams({ lat: centerLat, lng: centerLng });
    if (filters.categorySlug) params.set('categorySlug', filters.categorySlug);
    router.push(`/activities/create/step-1?${params.toString()}` as Href);
  }, [filters.categorySlug, router, viewport]);

  const clusterListEntries = useMemo<ClusterListEntry[]>(() => {
    if (pins.length > 0) {
      return pins.map((pin) => ({
        id: pin.activityId,
        title: pin.title,
        detail: `${pin.venueName} · ${pin.neighborhoodName} · ${pin.costLabel}`,
        accessibilityLabel: `Select ${pin.title}`,
        onSelect: () => {
          setClusterListVisible(false);
          handlePinTap(pin);
        },
      }));
    }
    return clusters.map((cluster, idx) => ({
      id: cluster.clusterId,
      title: `Pune hotspot #${idx + 1} (${cluster.count} plans)`,
      detail: 'Zoom into this pocket to inspect individual plans',
      accessibilityLabel: `Zoom into hotspot ${idx + 1} with ${cluster.count} plans`,
      onSelect: () => {
        setClusterListVisible(false);
        handleClusterPress(cluster);
      },
    }));
  }, [clusters, handleClusterPress, handlePinTap, pins]);

  if (!mobileEnv.mapboxToken || mapUnavailable) {
    return (
      <View style={[styles.unavailable, { backgroundColor: colors.background }]}>
        <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
          Map Unavailable
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            { color: colors.onSurfaceVariant, marginTop: 12, textAlign: 'center' },
          ]}
        >
          Mapbox token is not configured. Please add EXPO_PUBLIC_MAPBOX_TOKEN to continue.
        </Text>
        <Button label="Back to List" onPress={onSwitchToList} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const showEmptyOverlay =
    !discoveryQuery.isLoading &&
    viewport !== null &&
    (result?.totalInBounds ?? 0) === 0 &&
    !selectedActivityId;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={MAP_STYLES[mapStyle]}
        onMapIdle={handleMapIdle}
        onCameraChanged={(state) => {
          if (state.gestures?.isGestureActive) {
            userPanningRef.current = true;
          }
        }}
        onPress={() => {
          if (selectedActivityId) setSelectedActivityId(null);
          if (selectedSpontaneousUserId) setSelectedSpontaneousUserId(null);
        }}
        scaleBarEnabled={false}
        compassEnabled={false}
        pitchEnabled
        rotateEnabled
        scrollEnabled
        zoomEnabled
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

        {mapStyle !== 'satelliteStreets' ? (
          <Mapbox.FillExtrusionLayer
            id="extroly-3d-buildings"
            existing={false}
            sourceID="composite"
            sourceLayerID="building"
            minZoomLevel={14}
            maxZoomLevel={22}
            filter={['==', 'extrude', 'true']}
            style={{
              fillExtrusionColor: MAP_3D_BUILDING_COLOR,
              fillExtrusionHeight: ['interpolate', ['linear'], ['zoom'], 14, 0, 14.5, ['get', 'height']],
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
        ) : null}

        {heatmapEnabled && heatGeoJson.features.length > 0 ? (
          <Mapbox.ShapeSource id="extroly-activity-heat-source" shape={heatGeoJson}>
            <Mapbox.HeatmapLayer
              id="extroly-activity-heatmap"
              minZoomLevel={9.5}
              maxZoomLevel={16.5}
              style={{
                heatmapWeight: ['interpolate', ['linear'], ['get', 'weight'], 1, 0.35, 12, 1],
                heatmapIntensity: ['interpolate', ['linear'], ['zoom'], 10, 0.9, 14, 1.4],
                heatmapRadius: ['interpolate', ['linear'], ['zoom'], 10, 22, 14, 38],
                heatmapColor: MAP_HEATMAP_STOPS.color as never,
                heatmapOpacity: [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  10,
                  0.72,
                  13.5,
                  0.45,
                  15.5,
                  0.16,
                ],
              }}
            />
          </Mapbox.ShapeSource>
        ) : null}

        {pins.map((pin) => {
          const isSelected = selectedActivityId === pin.activityId;
          return (
            <Mapbox.PointAnnotation
              key={`pin-${pin.activityId}-${isSelected ? 's' : 'd'}-${pin.spotsLeft}-${pin.viewerStatus ?? 'NONE'}`}
              id={`pin-${pin.activityId}`}
              coordinate={[pin.venueLng, pin.venueLat]}
              onSelected={() => handlePinTap(pin)}
            >
              <SnapchatStylePin
                categorySlug={pin.categorySlug}
                categoryColor={getMapCategoryColor(pin.categorySlug)}
                categoryIcon={pin.categoryIcon}
                timeLabel={formatTimeLabel(pin.startTime)}
                isUrgent={pin.isUrgent}
                spotsLeft={pin.spotsLeft}
                totalSpots={pin.maxParticipants}
                selected={isSelected}
                viewerStatus={pin.viewerStatus}
              />
            </Mapbox.PointAnnotation>
          );
        })}

        {clusters.map((cluster) => (
          <Mapbox.PointAnnotation
            key={`cluster-${cluster.clusterId}-${cluster.count}`}
            id={`cluster-${cluster.clusterId}`}
            coordinate={[cluster.centerLng, cluster.centerLat]}
            onSelected={() => handleClusterPress(cluster)}
          >
            <SnapchatStyleClusterPin
              count={cluster.count}
              categoryMix={cluster.categoryMix ?? []}
            />
          </Mapbox.PointAnnotation>
        ))}

        {spontaneousUsers.map((user) => (
          <Mapbox.PointAnnotation
            key={`spontaneous-${user.userId}-${selectedSpontaneousUserId === user.userId ? 's' : 'd'}`}
            id={`spontaneous-${user.userId}`}
            coordinate={[user.lng, user.lat]}
            onSelected={() => handleSelectLiveUser(user)}
          >
            <SpontaneousMarker
              user={user}
              selected={selectedSpontaneousUserId === user.userId}
              onPress={() => handleSelectLiveUser(user)}
            />
          </Mapbox.PointAnnotation>
        ))}

        {userLocation ? (
          <Mapbox.PointAnnotation id="user-location" coordinate={userLocation}>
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
        ) : null}
      </Mapbox.MapView>

      <MapCategoryChips
        categories={CANONICAL_MAP_CATEGORIES}
        selectedCategories={filters.categorySlug ? [filters.categorySlug] : []}
        onToggleCategory={handleCategoryToggle}
        topOffset={10}
        onOpenSearch={onOpenSearch}
        hasSearchQuery={hasSearchQuery}
        onOpenFilters={onOpenFilters}
        activeFilterCount={activeFilterCount}
      />

      <SearchAreaButton
        visible={searchAreaVisible}
        loading={discoveryQuery.isFetching}
        onPress={handleSearchArea}
        topOffset={60}
      />

      <MapControlPanel
        onOpenLayers={() => setLayersSheetVisible(true)}
        onBrowseList={clusterListEntries.length > 0 ? () => setClusterListVisible(true) : undefined}
        onRecenter={handleRecenter}
        onCurrentLocation={handleCurrentLocation}
        onZoomIn={() => handleZoomDelta(1)}
        onZoomOut={() => handleZoomDelta(-1)}
        locationLoading={locationBusy}
        followMode={followUserLocation}
        onToggleFollow={() => setFollowUserLocation(!followUserLocation)}
        topOffset={62}
      />

      {!selectedActivityId ? (
        <MapLiveDock
          spontaneousUsers={spontaneousUsers}
          selectedUserId={selectedSpontaneousUserId}
          onSelectUser={handleSelectLiveUser}
          isLive={Boolean(mySpontaneous)}
          onPressGhostOrLive={handleOpenImFreeNow}
          inViewCount={result?.totalInBounds ?? 0}
          onPressInView={clusterListEntries.length > 0 ? () => setClusterListVisible(true) : undefined}
          bottomOffset={Math.max(16, insets.bottom + 12)}
        />
      ) : null}

      {showEmptyOverlay ? (
        <MapEmptyOverlay
          onZoomOut={handleZoomOutEmpty}
          onCreatePlan={handleCreatePlanHere}
          bottomOffset={Math.max(72, insets.bottom + 68)}
          hasActiveFilters={activeFilterCount > 0 || hasSearchQuery}
        />
      ) : null}

      {cachedPreview ? (
        <SnapMapPreviewCard
          activity={previewQuery.data ?? cachedPreview}
          onQuickJoin={handleQuickJoin}
          onOpenChat={handleOpenChat}
          onViewFull={handleViewFull}
          onDismiss={handleDismissPreview}
          joining={joinMutation.isPending}
          visible={Boolean(selectedActivityId) && (Boolean(previewQuery.data) || cachedPreview.id === selectedActivityId)}
          bottomInset={insets.bottom}
        />
      ) : null}

      {toastMessage ? (
        <View
          style={[
            styles.toast,
            { backgroundColor: colors.inverseSurface },
          ]}
        >
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.inverseOnSurface }]}>
            {toastMessage}
          </Text>
        </View>
      ) : null}

      <MapLayerSheet
        visible={layersSheetVisible}
        onClose={() => setLayersSheetVisible(false)}
        mapStyle={mapStyle}
        onSelectStyle={setMapStyle}
        heatmapEnabled={heatmapEnabled}
        onToggleHeatmap={() => setHeatmapEnabled((prev) => !prev)}
        liveFriendsEnabled={liveFriendsEnabled}
        onToggleLiveFriends={() => setLiveFriendsEnabled((prev) => !prev)}
        isLiveSpontaneous={Boolean(mySpontaneous)}
        onToggleGhostMode={() => void handleToggleGhostMode()}
        ghostModePending={deactivateSpontaneous.isPending}
      />

      <ClusterListSheet
        visible={clusterListVisible}
        entries={clusterListEntries}
        onClose={() => setClusterListVisible(false)}
      />

      <SpontaneousUserSheet
        user={selectedSpontaneousUser}
        visible={selectedSpontaneousUserId !== null}
        onClose={() => setSelectedSpontaneousUserId(null)}
      />

      <SafetyChecklistSheet
        visible={safetySheetVisible}
        loading={joinMutation.isPending}
        onClose={() => setSafetySheetVisible(false)}
        onConfirm={() => void executeJoin()}
      />

      <RequestJoinSheet
        visible={requestSheetVisible}
        loading={joinMutation.isPending}
        onClose={() => setRequestSheetVisible(false)}
        onSubmit={(introNote) => void executeJoin(introNote)}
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
    top: 76,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    zIndex: 80,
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
