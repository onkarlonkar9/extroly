import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { StyleSheet, Text, View, Platform } from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { Button } from '../../../shared/components';
import type { ExploreFilterValues } from '../../../shared/models/explore';

export interface ExploreMapViewProps {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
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
        <Text style={[getTextStyle('title-lg', fontsLoaded), { color: colors.onSurface }]}>
          Map requires Development Build
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            { color: colors.onSurfaceVariant, marginTop: 12 },
          ]}
        >
          The interactive Pune map with real GPS locations and Snapchat-style 3D perspective
          requires a custom Development Build with Mapbox native modules.
        </Text>
        <Text
          style={[
            getTextStyle('body-sm', fontsLoaded),
            { color: colors.onSurfaceVariant, marginTop: 8 },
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
    textAlign: 'center',
  },
});
import Mapbox from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ExploreFilterValues } from '../../../shared/models/explore';
import { useOwnProfileQuery } from '../../profile/hooks/useProfileQueries';
import { LocationPermissionModal } from '../../profile/components/LocationPermissionModal';
import { useNetworkStore, selectIsOffline } from '../../../shared/store/networkStore';
import { AppIcon, Button, IconButton, ToastBanner } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { mobileEnv } from '../../../shared/config/env';
import { isApiClientError } from '../../../shared/api/types';
import { useExploreFilterStore } from '../../explore/store/exploreFilterStore';
import { useNeighborhoodsQuery } from '../../auth/hooks/useAuthMutations';
import type { NeighborhoodDto } from '../../auth/api/authApi';
import { useCreateActivityDraftStore } from '../../activities/store/createDraftStore';
import { useMapDiscovery, useMapPreview, useMapSpontaneous } from '../hooks/useMapDiscovery';
import type { MapFilterValues, MapPin, MapServerCluster, MapViewport, MapSpontaneousUser } from '../api/mapApi';
import { ClusterListSheet, type ClusterListEntry } from './ClusterListSheet';
import { MapPinMarker } from './MapPinMarker';
import { SpontaneousMarker } from './SpontaneousMarker';
import { MapPreviewCard } from './MapPreviewCard';
import { MapEmptyOverlay } from './MapEmptyOverlay';
import {
  EXTROLY_MAP_STYLE,
  MAP_BRAND_COLORS,
  PUNE_MAP_BOUNDS,
  PUNE_MAP_CENTER,
} from '../mapboxStyle';

if (mobileEnv.mapboxToken) {
  Mapbox.setAccessToken(mobileEnv.mapboxToken);
}

interface MapIdleState {
  properties: {
    center: number[];
    bounds: { ne: number[]; sw: number[] };
    zoom: number;
  };
}

type MapFeatureProperties = Record<string, string | number | boolean | null>;
type MapPointFeature = GeoJSON.Feature<GeoJSON.Point, MapFeatureProperties>;
type MapFeatureCollection = GeoJSON.FeatureCollection<GeoJSON.Point, MapFeatureProperties>;

const MAP_PIN_MARKER_LIMIT = 80;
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

function getViewport(state: MapIdleState): MapViewport | null {
  const ne = state.properties.bounds.ne;
  const sw = state.properties.bounds.sw;
  const east = roundCoordinate(boundedCoordinate(ne[0] ?? 0, MAP_MIN_LNG, MAP_MAX_LNG));
  const west = roundCoordinate(boundedCoordinate(sw[0] ?? 0, MAP_MIN_LNG, MAP_MAX_LNG));
  const north = roundCoordinate(boundedCoordinate(ne[1] ?? 0, MAP_MIN_LAT, MAP_MAX_LAT));
  const south = roundCoordinate(boundedCoordinate(sw[1] ?? 0, MAP_MIN_LAT, MAP_MAX_LAT));
  if (east <= west || north <= south) return null;
  return { north, south, east, west, zoom: Math.round(state.properties.zoom * 10) / 10 };
}

function viewportCenter(viewport: MapViewport): [number, number] {
  return [(viewport.east + viewport.west) / 2, (viewport.north + viewport.south) / 2];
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

function nearestNeighborhood(
  center: [number, number],
  neighborhoods: NeighborhoodDto[],
): NeighborhoodDto | null {
  let closest: NeighborhoodDto | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const neighborhood of neighborhoods) {
    const distance = distanceMeters(center, [neighborhood.centroidLng, neighborhood.centroidLat]);
    if (distance < closestDistance) {
      closest = neighborhood;
      closestDistance = distance;
    }
  }
  return closest;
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

function pinFeature(pin: MapPin, index: number): MapPointFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [pin.venueLng, pin.venueLat] },
    properties: {
      kind: 'pin',
      activityId: pin.activityId,
      title: pin.title,
      pinBadge: pin.pinBadge,
      neighborhoodName: pin.neighborhoodName,
      venueName: pin.venueName,
      startTime: pin.startTime,
      costLabel: pin.costLabel,
      spotsLeft: pin.spotsLeft,
      isUrgent: pin.isUrgent,
      customMarker: index < MAP_PIN_MARKER_LIMIT,
    },
  };
}

function serverClusterFeature(cluster: MapServerCluster): MapPointFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [cluster.centerLng, cluster.centerLat] },
    properties: {
      kind: 'server-cluster',
      serverCluster: true,
      clusterId: cluster.clusterId,
      point_count: cluster.count,
      point_count_abbreviated: cluster.count,
      west: cluster.expansionBounds.west,
      south: cluster.expansionBounds.south,
      east: cluster.expansionBounds.east,
      north: cluster.expansionBounds.north,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function numberProperty(properties: Record<string, unknown>, key: string): number | null {
  const value = properties[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringProperty(properties: Record<string, unknown>, key: string): string | null {
  const value = properties[key];
  return typeof value === 'string' ? value : null;
}

export default function ExploreMapView({
  filters,
  isActive,
  onSwitchToList,
}: {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded } = useTheme();
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);
  const profile = useOwnProfileQuery();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const isOffline = useNetworkStore(selectIsOffline);
  const mapCamera = useExploreFilterStore((state) => state.mapCamera);
  const setMapCamera = useExploreFilterStore((state) => state.setMapCamera);
  const selectedActivityId = useExploreFilterStore((state) => state.selectedMapActivityId);
  const setSelectedActivityId = useExploreFilterStore((state) => state.setSelectedMapActivityId);
  const ensureCreateDraft = useCreateActivityDraftStore((state) => state.ensureDraft);
  const cameraRef = useRef<Mapbox.Camera>(null);
  const shapeSourceRef = useRef<Mapbox.ShapeSource>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInitialViewport = useRef(false);
  const searchAfterIdleRef = useRef(false);
  const lastCameraRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const lastSearchRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const userMovedCamera = useRef(false);
  const usedPersonalLocation = useRef(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [currentZoom, setCurrentZoom] = useState(13.5);
  const [searchAreaVisible, setSearchAreaVisible] = useState(false);
  const [clusterSheetVisible, setClusterSheetVisible] = useState(false);
  const [clusterEntries, setClusterEntries] = useState<ClusterListEntry[]>([]);
  const [permissionModalVisible, setPermissionModalVisible] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [mapUnavailable, setMapUnavailable] = useState(!mobileEnv.mapboxToken);
  const latestViewportRef = useRef<MapViewport | null>(null);

  const mapFilters = useMemo(() => toMapFilters(filters), [filters]);
  const mapFilterSignature = JSON.stringify(mapFilters);
  const selectedFilterSignatureRef = useRef(mapFilterSignature);
  const discoveryQuery = useMapDiscovery(
    viewport,
    mapFilters,
    isActive && isFocused && !mapUnavailable,
  );
  const spontaneousQuery = useMapSpontaneous(
    viewport,
    isActive && isFocused && !mapUnavailable && currentZoom >= 12,
  );
  const previewQuery = useMapPreview(selectedActivityId, isActive && isFocused && !mapUnavailable);
  const refetchPreview = previewQuery.refetch;
  const result = discoveryQuery.data;
  const spontaneousUsers = spontaneousQuery.data?.items ?? [];
  const pins = result?.mode === 'PINS' ? result.items : [];
  const [selectedSpontaneousId, setSelectedSpontaneousId] = useState<string | null>(null);
  const neighborhood = profile.data?.neighborhood;
  const initialCenter: [number, number] =
    mapCamera?.center ??
    (neighborhood ? [neighborhood.centroidLng, neighborhood.centroidLat] : PUNE_MAP_CENTER);
  const initialZoom = mapCamera?.zoom ?? 13.5;

  const features = useMemo<MapFeatureCollection>(() => {
    const items =
      result?.mode === 'CLUSTERS' ? result.items.map(serverClusterFeature) : pins.map(pinFeature);
    return { type: 'FeatureCollection', features: items };
  }, [pins, result]);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (isActive && isFocused && selectedActivityId) void refetchPreview();
      return undefined;
    }, [isActive, isFocused, refetchPreview, selectedActivityId]),
  );

  useEffect(() => {
    if (
      !isActive ||
      !isFocused ||
      !selectedActivityId ||
      !discoveryQuery.isSuccess ||
      !result ||
      selectedFilterSignatureRef.current === mapFilterSignature
    ) {
      return;
    }
    const stillVisible =
      result.mode === 'PINS' && result.items.some((pin) => pin.activityId === selectedActivityId);
    if (stillVisible) {
      selectedFilterSignatureRef.current = mapFilterSignature;
      return;
    }
    if (!stillVisible) {
      setSelectedActivityId(null);
      setToastMessage('This plan is hidden by your current filters.');
    }
  }, [
    discoveryQuery.dataUpdatedAt,
    discoveryQuery.isSuccess,
    isActive,
    isFocused,
    mapFilterSignature,
    result,
    selectedActivityId,
    setSelectedActivityId,
  ]);

  useEffect(() => {
    if (
      !selectedActivityId ||
      !previewQuery.isError ||
      !isApiClientError(previewQuery.error) ||
      previewQuery.error.status !== 404
    ) {
      return;
    }
    setSelectedActivityId(null);
    setToastMessage('Plan ended');
  }, [previewQuery.error, previewQuery.isError, selectedActivityId, setSelectedActivityId]);

  const browseEntries = useMemo<ClusterListEntry[]>(() => {
    if (result?.mode === 'CLUSTERS') {
      return result.items.map((cluster) => ({
        id: cluster.clusterId,
        title: `${cluster.count} plans in this area`,
        detail: 'Zoom in to see each public venue',
        accessibilityLabel: `${cluster.count} activity plans in a map cluster. Zoom in to browse venues.`,
        onSelect: () => {
          setClusterSheetVisible(false);
          cameraRef.current?.setCamera({
            centerCoordinate: [cluster.centerLng, cluster.centerLat],
            zoomLevel: Math.min(16, Math.max(currentZoom + 2, 13)),
            animationMode: 'easeTo',
            animationDuration: 350,
          });
        },
      }));
    }
    return pins.map((pin) => ({
      id: pin.activityId,
      title: pin.title,
      detail: `${pin.venueName} · ${pin.neighborhoodName} · ${pin.costLabel}`,
      accessibilityLabel: `${pin.title}, ${pin.venueName}, ${pin.neighborhoodName}, ${pin.costLabel}, ${pin.spotsLeft} spots left`,
      onSelect: () => {
        setClusterSheetVisible(false);
        selectedFilterSignatureRef.current = mapFilterSignature;
        setSelectedActivityId(pin.activityId);
      },
    }));
  }, [currentZoom, mapFilterSignature, pins, result, setSelectedActivityId]);

  useEffect(
    () => () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!isActive || !isFocused) setPermissionModalVisible(false);
  }, [isActive, isFocused]);

  useEffect(() => {
    if (!neighborhood || mapCamera || userMovedCamera.current) return;
    cameraRef.current?.setCamera({
      centerCoordinate: [neighborhood.centroidLng, neighborhood.centroidLat],
      zoomLevel: 13.5,
      animationMode: 'easeTo',
      animationDuration: 300,
    });
  }, [mapCamera, neighborhood?.centroidLat, neighborhood?.centroidLng]);

  const onMapIdle = useCallback(
    (state: MapIdleState) => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        const nextViewport = getViewport(state);
        const center: [number, number] = [
          state.properties.center[0] ?? 0,
          state.properties.center[1] ?? 0,
        ];
        const zoom = state.properties.zoom;
        setCurrentZoom(zoom);
        const previousCamera = lastCameraRef.current;
        if (
          previousCamera &&
          distanceMeters(previousCamera.center, center) < 50 &&
          Math.abs(previousCamera.zoom - zoom) < 0.08
        ) {
          return;
        }
        lastCameraRef.current = { center, zoom };
        if (!nextViewport) return;
        latestViewportRef.current = nextViewport;

        if (searchAfterIdleRef.current) {
          searchAfterIdleRef.current = false;
          lastSearchRef.current = { center, zoom };
          setViewport(nextViewport);
          setSearchAreaVisible(false);
          if (profile.isSuccess && !usedPersonalLocation.current) setMapCamera({ center, zoom });
          return;
        }

        const previousSearch = lastSearchRef.current;
        if (!hasInitialViewport.current) {
          hasInitialViewport.current = true;
          lastSearchRef.current = { center: viewportCenter(nextViewport), zoom };
          setViewport(nextViewport);
          if (profile.isSuccess && !usedPersonalLocation.current) setMapCamera({ center, zoom });
          return;
        }
        if (!previousSearch) return;

        const movedMeters = distanceMeters(previousSearch.center, center);
        const zoomChanged = Math.abs(previousSearch.zoom - zoom) >= 0.7;
        setSearchAreaVisible(movedMeters > 1_500 || zoomChanged);
        if (movedMeters < 50 && Math.abs(previousSearch.zoom - zoom) < 0.08) return;
        userMovedCamera.current = true;
        if (profile.isSuccess && !usedPersonalLocation.current) setMapCamera({ center, zoom });
      }, 350);
    },
    [profile.isSuccess, setMapCamera],
  );

  const openPreview = useCallback(
    (activityId: string) => {
      selectedFilterSignatureRef.current = mapFilterSignature;
      setSelectedActivityId(activityId);
    },
    [mapFilterSignature, setSelectedActivityId],
  );

  const openPin = useCallback(
    (pin: MapPin) => {
      const overlaps = pins.filter(
        (candidate) =>
          distanceMeters([pin.venueLng, pin.venueLat], [candidate.venueLng, candidate.venueLat]) <
          12,
      );
      if (overlaps.length > 1) {
        setClusterEntries(
          overlaps.map((candidate) => ({
            id: candidate.activityId,
            title: candidate.title,
            detail: `${candidate.venueName} · ${candidate.neighborhoodName} · ${candidate.costLabel}`,
            accessibilityLabel: `${candidate.title}, ${candidate.venueName}, ${candidate.neighborhoodName}, ${candidate.costLabel}`,
            onSelect: () => {
              setClusterSheetVisible(false);
              openPreview(candidate.activityId);
            },
          })),
        );
        setClusterSheetVisible(true);
        return;
      }
      openPreview(pin.activityId);
    },
    [openPreview, pins],
  );

  const onShapePress = useCallback(
    async (event: { features: GeoJSON.Feature[] }) => {
      const feature = event.features.find((item) => item.geometry.type === 'Point');
      if (!feature || !isRecord(feature.properties)) return;
      const properties = feature.properties;
      const coordinates = feature.geometry.type === 'Point' ? feature.geometry.coordinates : null;
      if (properties.serverCluster === true) {
        if (!coordinates) return;
        const clusterWest = numberProperty(properties, 'west');
        const clusterSouth = numberProperty(properties, 'south');
        const clusterEast = numberProperty(properties, 'east');
        const clusterNorth = numberProperty(properties, 'north');
        if (
          currentZoom >= 15.5 &&
          clusterWest !== null &&
          clusterSouth !== null &&
          clusterEast !== null &&
          clusterNorth !== null
        ) {
          setClusterEntries([
            {
              id: stringProperty(properties, 'clusterId') ?? 'map-cluster',
              title: `${numberProperty(properties, 'point_count') ?? 0} plans close together`,
              detail: 'Zoom in to load the individual venue pins',
              accessibilityLabel: 'Map activity cluster. Zoom in to load individual venue pins.',
              onSelect: () => {
                setClusterSheetVisible(false);
                cameraRef.current?.setCamera({
                  centerCoordinate: coordinates as [number, number],
                  zoomLevel: 17,
                  animationMode: 'easeTo',
                  animationDuration: 350,
                });
              },
            },
          ]);
          setClusterSheetVisible(true);
          return;
        }
        cameraRef.current?.setCamera({
          centerCoordinate: coordinates as [number, number],
          zoomLevel: Math.min(16, Math.max(currentZoom + 2, 13)),
          animationMode: 'easeTo',
          animationDuration: 350,
        });
        return;
      }

      if (typeof properties.point_count === 'number' && feature.geometry.type === 'Point') {
        try {
          const expansionZoom = await shapeSourceRef.current?.getClusterExpansionZoom(feature);
          if (expansionZoom && expansionZoom > currentZoom + 0.1) {
            cameraRef.current?.setCamera({
              centerCoordinate: feature.geometry.coordinates as [number, number],
              zoomLevel: Math.min(expansionZoom, 17),
              animationMode: 'easeTo',
              animationDuration: 300,
            });
            return;
          }
          const leaves: unknown = await shapeSourceRef.current?.getClusterLeaves(feature, 80, 0);
          if (isRecord(leaves) && Array.isArray(leaves.features)) {
            const leafIds = leaves.features
              .filter(isRecord)
              .map((leaf) =>
                isRecord(leaf.properties) ? stringProperty(leaf.properties, 'activityId') : null,
              )
              .filter((id): id is string => id !== null);
            const matches = pins.filter((pin) => leafIds.includes(pin.activityId));
            setClusterEntries(
              matches.map((pin) => ({
                id: pin.activityId,
                title: pin.title,
                detail: `${pin.venueName} · ${pin.neighborhoodName} · ${pin.costLabel}`,
                accessibilityLabel: `${pin.title}, ${pin.venueName}, ${pin.neighborhoodName}, ${pin.costLabel}`,
                onSelect: () => {
                  setClusterSheetVisible(false);
                  openPreview(pin.activityId);
                },
              })),
            );
            setClusterSheetVisible(true);
          }
        } catch {
          // If the native cluster query is unavailable, let the accessible browse list take over.
          setClusterEntries(browseEntries);
          setClusterSheetVisible(true);
        }
        return;
      }

      const activityId = stringProperty(properties, 'activityId');
      if (activityId) openPreview(activityId);
    },
    [browseEntries, currentZoom, openPreview, pins],
  );

  const requestNearMe = useCallback(async () => {
    setPermissionModalVisible(false);
    setLocationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        const areaName = neighborhood?.name ?? 'your Pune neighborhood';
        setToastMessage(`Showing plans around ${areaName}`);
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      usedPersonalLocation.current = true;
      userMovedCamera.current = true;
      cameraRef.current?.setCamera({
        centerCoordinate: [position.coords.longitude, position.coords.latitude],
        zoomLevel: 14,
        animationMode: 'easeTo',
        animationDuration: 450,
      });
    } catch {
      const areaName = neighborhood?.name ?? 'your Pune neighborhood';
      setToastMessage(`Showing plans around ${areaName}`);
    } finally {
      setLocationBusy(false);
    }
  }, [neighborhood?.name]);

  const zoomOutToPune = useCallback(() => {
    const currentCamera = lastCameraRef.current;
    const currentViewport = latestViewportRef.current;
    if (
      currentCamera &&
      currentViewport &&
      currentCamera.zoom <= 11.8 &&
      distanceMeters(currentCamera.center, PUNE_MAP_CENTER) < 50
    ) {
      lastSearchRef.current = { center: currentCamera.center, zoom: currentCamera.zoom };
      setViewport(currentViewport);
      setSearchAreaVisible(false);
      return;
    }
    searchAfterIdleRef.current = true;
    cameraRef.current?.setCamera({
      centerCoordinate: PUNE_MAP_CENTER,
      zoomLevel: 11.8,
      animationMode: 'easeTo',
      animationDuration: 350,
    });
  }, []);

  const createPlanHere = useCallback(() => {
    if (isOffline) {
      setToastMessage('Reconnect before creating a plan.');
      return;
    }
    const ownProfile = profile.data;
    if (!ownProfile?.id) {
      setToastMessage('Your profile is still loading. Try again shortly.');
      return;
    }
    const ownerUserId = ownProfile.id;
    const center = lastCameraRef.current?.center ?? mapCamera?.center ?? initialCenter;
    const selectedNeighborhood =
      nearestNeighborhood(center, neighborhoodsQuery.data ?? []) ?? ownProfile.neighborhood;
    if (!selectedNeighborhood) {
      setToastMessage('Choose a Pune neighborhood before creating a plan.');
      return;
    }

    // Only the public neighborhood centroid enters the saved draft; map/GPS center stays ephemeral.
    ensureCreateDraft(ownerUserId, {
      categorySlug: filters.categorySlug,
      neighborhoodId: selectedNeighborhood.id,
      lat: selectedNeighborhood.centroidLat,
      lng: selectedNeighborhood.centroidLng,
    });
    router.push('/activities/create/step-1' as Href);
  }, [
    ensureCreateDraft,
    filters.categorySlug,
    initialCenter,
    isOffline,
    mapCamera?.center,
    neighborhoodsQuery.data,
    profile.data,
    router,
  ]);

  const retryMap = useCallback(() => {
    if (isOffline) return;
    setMapUnavailable(false);
    if (!mobileEnv.mapboxToken) {
      setMapUnavailable(true);
      return;
    }
    void discoveryQuery.refetch();
  }, [discoveryQuery, isOffline]);

  const openActivity = useCallback(
    (id: string) => router.push(`/activities/${id}` as Href),
    [router],
  );

  const handleSearchArea = useCallback(() => {
    const camera = lastCameraRef.current;
    const current = latestViewportRef.current;
    if (!camera || !current || isOffline) return;
    lastSearchRef.current = { center: camera.center, zoom: camera.zoom };
    setViewport(current);
    setSearchAreaVisible(false);
  }, [isOffline]);

  if (!mobileEnv.mapboxToken || mapUnavailable) {
    return (
      <View
        style={[styles.unavailable, { backgroundColor: colors.background }]}
        testID="map-unavailable"
      >
        <View style={[styles.unavailableIcon, { backgroundColor: colors.secondaryContainer }]}>
          <AppIcon name="map" size={30} color={colors.onSecondaryContainer} />
        </View>
        <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
          Map tiles are unavailable
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.unavailableMessage,
            { color: colors.onSurfaceVariant },
          ]}
        >
          {mobileEnv.mapboxToken
            ? 'Reconnect and try loading the Pune map again.'
            : 'Add the public Mapbox token to this app to load the interactive Pune map.'}
        </Text>
        {mobileEnv.mapboxToken ? (
          <Button label="Retry map" onPress={retryMap} disabled={isOffline} />
        ) : null}
        <Button label="Switch to List View" variant="tertiary" onPress={onSwitchToList} />
      </View>
    );
  }

  const mapEntries: ClusterListEntry[] = browseEntries;
  const loadingInitialPins = discoveryQuery.isLoading && !result;

  return (
    <View
      style={[styles.root, { backgroundColor: MAP_BRAND_COLORS.canvas }]}
      testID="explore-map-view"
    >
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={EXTROLY_MAP_STYLE}
        onMapIdle={onMapIdle}
        onMapLoadingError={() => setMapUnavailable(true)}
        compassEnabled={true}
        scaleBarEnabled={false}
        pitchEnabled={true}
        rotateEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        attributionEnabled={false}
        logoEnabled={false}
      >
        <Mapbox.Camera
          ref={cameraRef}
          centerCoordinate={initialCenter}
          zoomLevel={initialZoom}
          pitch={45}
          minZoomLevel={8}
          maxZoomLevel={18}
          maxBounds={PUNE_MAP_BOUNDS}
          allowUpdates={isActive && isFocused}
        />
        <Mapbox.ShapeSource
          id="extroly-map-activities"
          ref={shapeSourceRef}
          shape={features}
          cluster={result?.mode !== 'CLUSTERS'}
          clusterRadius={48}
          clusterMaxZoomLevel={14}
          onPress={onShapePress}
          hitbox={{ width: 48, height: 48 }}
        >
          <Mapbox.CircleLayer
            id="extroly-map-cluster-circles"
            filter={['has', 'point_count']}
            style={{
              circleColor: [
                'case',
                ['>=', ['get', 'point_count'], 10],
                MAP_BRAND_COLORS.deepCobalt,
                MAP_BRAND_COLORS.cobalt,
              ],
              circleRadius: ['step', ['get', 'point_count'], 18, 10, 22, 30, 24],
              circleStrokeColor: MAP_BRAND_COLORS.white,
              circleStrokeWidth: 2,
            }}
          />
          <Mapbox.SymbolLayer
            id="extroly-map-cluster-count"
            filter={['has', 'point_count']}
            style={{
              textField: ['get', 'point_count_abbreviated'],
              textSize: 13,
              textColor: MAP_BRAND_COLORS.white,
              textFont: ['DIN Offc Pro Medium', 'Arial Unicode MS Regular'],
              textAllowOverlap: true,
              textIgnorePlacement: true,
            }}
          />
          <Mapbox.SymbolLayer
            id="extroly-map-pin-labels"
            filter={['all', ['!', ['has', 'point_count']], ['!=', ['get', 'customMarker'], true]]}
            style={{
              textField: ['get', 'pinBadge'],
              textSize: 12,
              textColor: [
                'case',
                ['==', ['get', 'activityId'], selectedActivityId ?? ''],
                MAP_BRAND_COLORS.white,
                MAP_BRAND_COLORS.deepCobalt,
              ],
              textHaloColor: [
                'case',
                ['==', ['get', 'activityId'], selectedActivityId ?? ''],
                MAP_BRAND_COLORS.cobalt,
                MAP_BRAND_COLORS.white,
              ],
              textHaloWidth: 5,
              textFont: ['DIN Offc Pro Medium', 'Arial Unicode MS Regular'],
              textAllowOverlap: true,
              textIgnorePlacement: true,
            }}
          />
        </Mapbox.ShapeSource>

        {/* NOTE: 3D Buildings layer commented out - requires @rnmapbox/maps v10+
             To enable: Upgrade to latest version and uncomment below
        {currentZoom >= 15 && (
          <Mapbox.FillExtrusionLayer
            id="extroly-3d-buildings"
            sourceID="composite"
            sourceLayerID="building"
            minZoomLevel={15}
            filter={['==', ['get', 'extrude'], 'true']}
            style={{
              fillExtrusionColor: MAP_BRAND_COLORS.building,
              fillExtrusionHeight: ['get', 'height'],
              fillExtrusionBase: ['get', 'min_height'],
              fillExtrusionOpacity: 0.7,
            }}
          />
        )}
        */}

        {result?.mode === 'PINS' && currentZoom >= 15
          ? pins.slice(0, MAP_PIN_MARKER_LIMIT).map((pin) => (
              <Mapbox.MarkerView
                key={pin.activityId}
                coordinate={[pin.venueLng, pin.venueLat]}
                anchor={{ x: 0.5, y: 1 }}
                allowOverlap
                isSelected={pin.activityId === selectedActivityId}
                minZoom={15}
                maxZoom={17}
              >
                <MapPinMarker
                  pin={pin}
                  selected={pin.activityId === selectedActivityId}
                  onPress={() => openPin(pin)}
                />
              </Mapbox.MarkerView>
            ))
          : null}

        {/* Spontaneous "I'm Free Now" User Markers */}
        {spontaneousUsers.length > 0 && currentZoom >= 12
          ? spontaneousUsers.map((user) => (
              <Mapbox.MarkerView
                key={user.id}
                coordinate={[user.lng, user.lat]}
                anchor={{ x: 0.5, y: 0.5 }}
                allowOverlap
                isSelected={user.id === selectedSpontaneousId}
              >
                <SpontaneousMarker
                  user={user}
                  selected={user.id === selectedSpontaneousId}
                  onPress={() => {
                    setSelectedSpontaneousId(user.id === selectedSpontaneousId ? null : user.id);
                    setSelectedActivityId(null);
                    router.push(`/people/${user.userId}` as Href);
                  }}
                />
              </Mapbox.MarkerView>
            ))
          : null}
      </Mapbox.MapView>

      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {loadingInitialPins ? (
          <View
            style={[
              styles.loadingPill,
              elevation.level2,
              { backgroundColor: colors.surfaceContainerLowest },
            ]}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Finding plans nearby
            </Text>
          </View>
        ) : null}

        {/* Spontaneous Users Live Badge */}
        {spontaneousUsers.length > 0 && !loadingInitialPins ? (
          <View
            style={[
              styles.spontaneousBadge,
              elevation.level2,
              {
                backgroundColor: colors.tertiaryContainer,
                borderRadius: 20,
              },
            ]}
          >
            <AppIcon name="bolt" size={16} color={colors.onTertiaryContainer} />
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onTertiaryContainer },
              ]}
            >
              {spontaneousUsers.length} free now
            </Text>
          </View>
        ) : null}

        {discoveryQuery.isError ? (
          <View
            style={[
              styles.apiError,
              elevation.level2,
              { backgroundColor: colors.surfaceContainerLowest },
            ]}
          >
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                styles.apiErrorCopy,
                { color: colors.onSurface },
              ]}
            >
              {isOffline
                ? 'Reconnect to search this map.'
                : 'We could not load plans for this area.'}
            </Text>
            <Button
              label="Retry"
              compact
              variant="tertiary"
              onPress={() => void discoveryQuery.refetch()}
              disabled={isOffline}
            />
            <Button
              label="Switch to List View"
              compact
              variant="tertiary"
              onPress={onSwitchToList}
            />
          </View>
        ) : null}

        {discoveryQuery.isSuccess &&
        !discoveryQuery.isFetching &&
        !searchAreaVisible &&
        result?.totalInBounds === 0 &&
        !selectedActivityId ? (
          <MapEmptyOverlay onZoomOut={zoomOutToPune} onCreatePlan={createPlanHere} />
        ) : null}

        <View style={styles.topActions}>
          {searchAreaVisible ? (
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel="Search this area"
              accessibilityState={{ disabled: isOffline || discoveryQuery.isFetching }}
              disabled={isOffline || discoveryQuery.isFetching}
              onPress={handleSearchArea}
              style={({ pressed }) => [
                styles.searchAreaPill,
                elevation.level2,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.primaryContainer,
                },
                pressed && styles.pressed,
              ]}
              testID="map-search-this-area"
            >
              {discoveryQuery.isFetching ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <AppIcon name="explore" size={18} color={colors.primary} />
              )}
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Search this area
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={[styles.bottomActions, { bottom: selectedActivityId ? 205 : 80 }]}>
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Browse ${result?.totalInBounds ?? 0} map plans`}
            onPress={() => {
              setClusterEntries(mapEntries);
              setClusterSheetVisible(true);
            }}
            style={({ pressed }) => [
              styles.browsePill,
              elevation.level2,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
              },
              pressed && styles.pressed,
            ]}
            testID="map-browse-plans"
          >
            <AppIcon name="list" size={18} color={colors.primary} />
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}>
              Browse {result?.totalInBounds ?? 0} plans
            </Text>
          </Pressable>
          <IconButton
            iconName="my_location"
            accessibilityLabel="Near me"
            size="floating"
            surface="elevated"
            loading={locationBusy}
            onPress={() => setPermissionModalVisible(true)}
            testID="map-near-me"
          />
        </View>

        {selectedActivityId ? (
          <View style={styles.previewDock} pointerEvents="box-none">
            <MapPreviewCard
              preview={previewQuery.data}
              loading={previewQuery.isLoading}
              error={previewQuery.isError}
              onClose={() => setSelectedActivityId(null)}
              onRetry={() => void previewQuery.refetch()}
              onViewPlan={openActivity}
            />
          </View>
        ) : null}
      </View>

      <LocationPermissionModal
        visible={permissionModalVisible}
        onAllow={() => void requestNearMe()}
        onChooseManually={() => setPermissionModalVisible(false)}
      />
      <ClusterListSheet
        visible={clusterSheetVisible}
        entries={clusterEntries}
        onClose={() => setClusterSheetVisible(false)}
      />
      <ToastBanner
        visible={toastMessage.length > 0}
        message={toastMessage}
        onDismiss={() => setToastMessage('')}
        bottomOffset={selectedActivityId ? 205 : 86}
        testID="map-location-toast"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  unavailable: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  unavailableIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableMessage: { maxWidth: 360, textAlign: 'center', marginBottom: 4 },
  topActions: {
    position: 'absolute',
    top: 12,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  searchAreaPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingPill: {
    position: 'absolute',
    top: 72,
    alignSelf: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  spontaneousBadge: {
    position: 'absolute',
    top: 120,
    alignSelf: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  apiError: {
    position: 'absolute',
    top: 70,
    left: 16,
    right: 16,
    minHeight: 50,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  apiErrorCopy: { flex: 1 },
  bottomActions: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  browsePill: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  previewDock: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  pressed: { opacity: 0.84 },
});
