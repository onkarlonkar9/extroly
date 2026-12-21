/**
 * EXTROLY Snapchat-Style Map View (Interactive Web Canvas)
 * Mirrors Snap Map features across desktop & mobile web:
 * - Canonical category chips, spontaneous "Free Now" avatars & Ghost Mode
 * - Activity & multi-category cluster pins mapped to Pune viewport coordinates
 * - Swipeable / action-complete preview card with real Quick Join & Open Chat
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { isApiClientError } from '../../../shared/api/types';
import { EditorialIllustration } from '../../../shared/components';
import type { ActivitySummary } from '../../../shared/models/activity';
import type { ExploreFilterValues } from '../../../shared/models/explore';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { RequestJoinSheet } from '../../activities/components/RequestJoinSheet';
import { SafetyChecklistSheet } from '../../activities/components/SafetyChecklistSheet';
import { useJoinActivityMutation } from '../../activities/hooks/useActivityDetail';
import { useExploreSearch } from '../../explore/hooks/useExploreSearch';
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
  PUNE_MAP_CENTER,
} from '../mapboxStyle';
import { ClusterListSheet, type ClusterListEntry } from './ClusterListSheet';
import { MapCategoryChips } from './MapCategoryChips';
import { MapControlPanel } from './MapControlPanel';
import { MapEmptyOverlay } from './MapEmptyOverlay';
import { MapLayerSheet } from './MapLayerSheet';
import { MapLiveDock } from './MapLiveDock';
import { SnapMapPreviewCard } from './SnapMapPreviewCard';
import { SnapchatStyleClusterPin, SnapchatStylePin } from './SnapchatStylePin';
import { SpontaneousMarker } from './SpontaneousMarker';

const PUNE_VIEWPORTS: Record<11 | 13 | 15, MapViewport> = {
  11: { north: 18.66, south: 18.4, east: 73.98, west: 73.72, zoom: 11.8 },
  13: { north: 18.61, south: 18.45, east: 73.94, west: 73.76, zoom: 13.4 },
  15: { north: 18.57, south: 18.49, east: 73.91, west: 73.81, zoom: 15.0 },
};

function projectToCanvas(
  lat: number,
  lng: number,
  viewport: MapViewport,
): { topPct: number; leftPct: number } {
  const xRatio = (lng - viewport.west) / Math.max(0.01, viewport.east - viewport.west);
  const yRatio = (viewport.north - lat) / Math.max(0.01, viewport.north - viewport.south);
  return {
    leftPct: Math.min(86, Math.max(12, 10 + xRatio * 80)),
    topPct: Math.min(72, Math.max(20, 18 + yRatio * 56)),
  };
}

function formatTimeLabel(startTime: string): string {
  const diffMs = new Date(startTime).getTime() - Date.now();
  const diffMin = Math.max(0, Math.floor(diffMs / 60_000));
  const diffHours = Math.floor(diffMs / 3_600_000);
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHours < 24) return `${diffHours}h`;
  return diffHours < 48 ? 'Tomorrow' : 'Soon';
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

function summaryToPreview(activity: ActivitySummary): ActivityPreview {
  const spotsLeft = Math.max(0, activity.maxParticipants - activity.joinedCount);
  const hostFirst = activity.host.displayName.trim().split(/\s+/)[0] || 'Host';
  return {
    id: activity.id,
    title: activity.title,
    categorySlug: activity.category.slug,
    categoryName: activity.category.name,
    categoryColor: getMapCategoryColor(activity.category.slug),
    categoryIcon: activity.category.iconName,
    venueName: activity.venueName,
    neighborhoodName: activity.neighborhood.name,
    startTime: activity.startTime,
    participantCount: activity.joinedCount,
    maxParticipants: activity.maxParticipants,
    spotsLeft,
    costLabel: activity.costLabel,
    isPaidExperience: false,
    costAmountInr: null,
    joinMode: activity.joinRule === 'APPROVAL_REQUIRED' ? 'APPROVAL_REQUIRED' : 'OPEN',
    isUrgent: spotsLeft <= 2,
    hostFirstName: hostFirst,
    roundedDistanceKm: activity.roundedDistanceKm,
    coverUrl: activity.coverUrl,
    viewerStatus: activity.viewerStatus,
    isSaved: activity.isSaved,
    conversationId: null,
    participantPreviews: [],
  };
}

function summaryToPin(activity: ActivitySummary, index: number, total: number): MapPin {
  const cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, total))));
  const row = Math.floor(index / cols);
  const col = index % cols;
  const rows = Math.max(2, Math.ceil(Math.max(1, total) / cols));
  const spotsLeft = Math.max(0, activity.maxParticipants - activity.joinedCount);
  return {
    activityId: activity.id,
    title: activity.title,
    categorySlug: activity.category.slug,
    categoryIcon: activity.category.iconName,
    neighborhoodName: activity.neighborhood.name,
    venueName: activity.venueName,
    venueLat: 18.47 + (row / rows) * 0.1,
    venueLng: 73.79 + (col / cols) * 0.12,
    startTime: activity.startTime,
    joinRule: activity.joinRule,
    costLabel: activity.costLabel,
    joinedCount: activity.joinedCount,
    maxParticipants: activity.maxParticipants,
    spotsLeft,
    status: spotsLeft === 0 || activity.status === 'FULL' ? 'FULL' : 'PUBLISHED',
    viewerStatus: activity.viewerStatus,
    pinBadge: `${activity.costLabel} · ${spotsLeft} left`,
    isUrgent: spotsLeft <= 2,
  };
}

export default function ExploreMapView({
  filters,
  isActive,
  onOpenSearch,
  hasSearchQuery = false,
  onOpenFilters,
  activeFilterCount = 0,
}: {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
  onOpenSearch?: () => void;
  hasSearchQuery?: boolean;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
}): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  const offline = useNetworkStore(selectIsOffline);
  const profile = useOwnProfileQuery();
  const spontaneousFeedQuery = useSpontaneousFeedQuery();
  const mySpontaneous = spontaneousFeedQuery.data?.mine ?? null;
  const deactivateSpontaneous = useDeactivateSpontaneousMutation();
  const setFilter = useExploreFilterStore((state) => state.setFilter);
  const resetFilters = useExploreFilterStore((state) => state.resetFilters);

  const [zoomTier, setZoomTier] = useState<11 | 13 | 15>(13);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedSpontaneousUserId, setSelectedSpontaneousUserId] = useState<string | null>(null);
  const [heatmapEnabled, setHeatmapEnabled] = useState(true);
  const [liveFriendsEnabled, setLiveFriendsEnabled] = useState(true);
  const [layersSheetVisible, setLayersSheetVisible] = useState(false);
  const [clusterListVisible, setClusterListVisible] = useState(false);
  const [safetySheetVisible, setSafetySheetVisible] = useState(false);
  const [cachedPreview, setCachedPreview] = useState<ActivityPreview | null>(null);
  const [requestSheetVisible, setRequestSheetVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const viewport = PUNE_VIEWPORTS[zoomTier];
  const mapFilters = useMemo(() => toMapFilters(filters), [filters]);
  const mapQuery = useMapDiscovery(viewport, mapFilters, isActive);
  const spontaneousQuery = useMapSpontaneous(viewport, isActive && liveFriendsEnabled);
  const exploreFallbackQuery = useExploreSearch(filters);
  const previewQuery = useMapPreview(selectedActivityId, isActive && selectedActivityId !== null);
  const joinMutation = useJoinActivityMutation(selectedActivityId ?? '');

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fallbackActivities = useMemo(
    () => exploreFallbackQuery.data?.pages.flatMap((page) => page.items).slice(0, 18) ?? [],
    [exploreFallbackQuery.data],
  );

  const pins: MapPin[] = useMemo(() => {
    if (mapQuery.data?.mode === 'PINS') return mapQuery.data.items;
    if (mapQuery.isError && fallbackActivities.length > 0) {
      return fallbackActivities.map((item, idx) => summaryToPin(item, idx, fallbackActivities.length));
    }
    return [];
  }, [fallbackActivities, mapQuery.data, mapQuery.isError]);

  const clusters: MapServerCluster[] = useMemo(
    () => (mapQuery.data?.mode === 'CLUSTERS' ? mapQuery.data.items : []),
    [mapQuery.data],
  );

  const spontaneousUsers: MapSpontaneousUser[] = useMemo(
    () => (liveFriendsEnabled ? spontaneousQuery.data?.items ?? [] : []),
    [liveFriendsEnabled, spontaneousQuery.data?.items],
  );

  const activePreview: ActivityPreview | undefined = useMemo(() => {
    if (previewQuery.data) return previewQuery.data;
    if (!selectedActivityId) return undefined;
    const match = fallbackActivities.find((item) => item.id === selectedActivityId);
    return match ? summaryToPreview(match) : undefined;
  }, [fallbackActivities, previewQuery.data, selectedActivityId]);

  useEffect(() => {
    if (activePreview) {
      setCachedPreview(activePreview);
    }
  }, [activePreview]);

  const cardActivity = activePreview ?? cachedPreview;

  const selectedSpontaneousUser =
    spontaneousUsers.find((user) => user.userId === selectedSpontaneousUserId) ?? null;

  const handleCategoryToggle = useCallback(
    (categorySlug: string | null) => {
      setFilter('categorySlug', filters.categorySlug === categorySlug ? undefined : (categorySlug ?? undefined));
    },
    [filters.categorySlug, setFilter],
  );

  const handleZoomDelta = useCallback((direction: 1 | -1) => {
    setZoomTier((prev) => {
      if (direction === 1) return prev === 11 ? 13 : 15;
      return prev === 15 ? 13 : 11;
    });
  }, []);

  const executeJoin = useCallback(
    async (introNote?: string) => {
      if (!selectedActivityId) return;
      try {
        const result = await joinMutation.mutateAsync(introNote ? { introNote } : {});
        setSafetySheetVisible(false);
        setRequestSheetVisible(false);
        await Promise.all([mapQuery.refetch(), previewQuery.refetch()]);
        setToastMessage(
          result.outcome === 'JOINED'
            ? 'Seat confirmed! Group chat is ready.'
            : 'Request sent to the host.',
        );
      } catch (error) {
        setSafetySheetVisible(false);
        setRequestSheetVisible(false);
        setToastMessage(
          isApiClientError(error) ? error.message : 'Could not complete quick join right now.',
        );
      }
    },
    [joinMutation, mapQuery, previewQuery, selectedActivityId],
  );

  const handleQuickJoin = useCallback(() => {
    if (!selectedActivityId || !activePreview) return;
    if (offline) {
      setToastMessage("You're offline. Reconnect to join plans.");
      return;
    }
    if (activePreview.spotsLeft <= 0) {
      router.push(`/activities/${selectedActivityId}` as Href);
      return;
    }
    if (activePreview.joinMode === 'APPROVAL_REQUIRED') {
      setRequestSheetVisible(true);
      return;
    }
    if ((profile.data?.stats.lifetimeJoinsCount ?? 0) < 3) {
      setSafetySheetVisible(true);
      return;
    }
    void executeJoin();
  }, [
    activePreview,
    executeJoin,
    offline,
    profile.data?.stats.lifetimeJoinsCount,
    router,
    selectedActivityId,
  ]);

  const handleOpenImFreeNow = useCallback(() => {
    setLayersSheetVisible(false);
    router.push('/spontaneous' as Href);
  }, [router]);

  const handleToggleGhostMode = useCallback(async () => {
    if (mySpontaneous) {
      try {
        await deactivateSpontaneous.mutateAsync();
        setToastMessage('Ghost Mode enabled.');
      } catch {
        setToastMessage('Could not update status.');
      }
    } else {
      handleOpenImFreeNow();
    }
  }, [deactivateSpontaneous, handleOpenImFreeNow, mySpontaneous]);

  const clusterEntries: ClusterListEntry[] = useMemo(
    () =>
      pins.length > 0
        ? pins.map((pin) => ({
            id: pin.activityId,
            title: pin.title,
            detail: `${pin.venueName} · ${pin.neighborhoodName} · ${pin.costLabel}`,
            accessibilityLabel: `Select ${pin.title}`,
            onSelect: () => {
              setClusterListVisible(false);
              setSelectedActivityId(pin.activityId);
            },
          }))
        : clusters.map((cluster, idx) => ({
            id: cluster.clusterId,
            title: `Pune hotspot #${idx + 1} (${cluster.count} plans)`,
            detail: 'Zoom in to inspect individual venues',
            accessibilityLabel: `Zoom into hotspot ${idx + 1}`,
            onSelect: () => {
              setClusterListVisible(false);
              setZoomTier(15);
            },
          })),
    [clusters, pins],
  );

  const totalInBounds = mapQuery.data?.totalInBounds ?? pins.length;
  const showEmpty = !mapQuery.isLoading && totalInBounds === 0 && !selectedActivityId;

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLow }]}
      testID="explore-map-web-fallback"
    >
      <EditorialIllustration
        name="pune_map_canvas"
        height={720}
        borderRadius={0}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.canvasScrim, { backgroundColor: colors.background }]} />

      {heatmapEnabled
        ? pins.slice(0, 12).map((pin) => {
            const coords = projectToCanvas(pin.venueLat, pin.venueLng, viewport);
            return (
              <View
                key={`heat-${pin.activityId}`}
                pointerEvents="none"
                style={[
                  styles.heatHalo,
                  {
                    top: `${coords.topPct}%`,
                    left: `${coords.leftPct}%`,
                    backgroundColor: getMapCategoryColor(pin.categorySlug),
                  },
                ]}
              />
            );
          })
        : null}

      <View style={styles.pinsLayer} pointerEvents="box-none">
        {pins.map((pin) => {
          const coords = projectToCanvas(pin.venueLat, pin.venueLng, viewport);
          return (
            <Pressable
              key={pin.activityId}
              onPress={() => {
                setSelectedSpontaneousUserId(null);
                setSelectedActivityId(pin.activityId);
              }}
              style={[styles.pinWrapper, { top: `${coords.topPct}%`, left: `${coords.leftPct}%` }]}
            >
              <SnapchatStylePin
                categorySlug={pin.categorySlug}
                categoryColor={getMapCategoryColor(pin.categorySlug)}
                categoryIcon={pin.categoryIcon}
                timeLabel={formatTimeLabel(pin.startTime)}
                isUrgent={pin.isUrgent}
                spotsLeft={pin.spotsLeft}
                totalSpots={pin.maxParticipants}
                selected={selectedActivityId === pin.activityId}
                viewerStatus={pin.viewerStatus}
              />
            </Pressable>
          );
        })}

        {clusters.map((cluster) => {
          const coords = projectToCanvas(cluster.centerLat, cluster.centerLng, viewport);
          return (
            <Pressable
              key={cluster.clusterId}
              onPress={() => handleZoomDelta(1)}
              style={[styles.pinWrapper, { top: `${coords.topPct}%`, left: `${coords.leftPct}%` }]}
            >
              <SnapchatStyleClusterPin
                count={cluster.count}
                categoryMix={cluster.categoryMix ?? []}
              />
            </Pressable>
          );
        })}

        {spontaneousUsers.map((user) => {
          const coords = projectToCanvas(user.lat, user.lng, viewport);
          return (
            <View
              key={`web-live-${user.userId}`}
              style={[styles.pinWrapper, { top: `${coords.topPct}%`, left: `${coords.leftPct}%` }]}
            >
              <SpontaneousMarker
                user={user}
                selected={selectedSpontaneousUserId === user.userId}
                onPress={() => setSelectedSpontaneousUserId(user.userId)}
              />
            </View>
          );
        })}
      </View>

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

      <MapControlPanel
        onOpenLayers={() => setLayersSheetVisible(true)}
        onBrowseList={clusterEntries.length > 0 ? () => setClusterListVisible(true) : undefined}
        onRecenter={() => setZoomTier(13)}
        onCurrentLocation={() => setZoomTier(15)}
        onZoomIn={() => handleZoomDelta(1)}
        onZoomOut={() => handleZoomDelta(-1)}
        topOffset={62}
      />

      {!selectedActivityId ? (
        <MapLiveDock
          spontaneousUsers={spontaneousUsers}
          selectedUserId={selectedSpontaneousUserId}
          onSelectUser={(user) => setSelectedSpontaneousUserId(user.userId)}
          isLive={Boolean(mySpontaneous)}
          onPressGhostOrLive={handleOpenImFreeNow}
          inViewCount={totalInBounds}
          onPressInView={clusterEntries.length > 0 ? () => setClusterListVisible(true) : undefined}
          bottomOffset={18}
        />
      ) : null}

      {showEmpty ? (
        <MapEmptyOverlay
          onZoomOut={() => {
            resetFilters();
            setZoomTier(11);
          }}
          onCreatePlan={() =>
            router.push(
              `/activities/create/step-1?lat=${PUNE_MAP_CENTER[1]}&lng=${PUNE_MAP_CENTER[0]}` as Href,
            )
          }
          bottomOffset={72}
          hasActiveFilters={activeFilterCount > 0 || hasSearchQuery}
        />
      ) : null}

      {cardActivity ? (
        <SnapMapPreviewCard
          activity={cardActivity}
          onQuickJoin={handleQuickJoin}
          onOpenChat={() =>
            router.push(
              (cardActivity.conversationId
                ? `/chat/${cardActivity.conversationId}`
                : `/activities/${cardActivity.id}`) as Href,
            )
          }
          onViewFull={() => router.push(`/activities/${cardActivity.id}` as Href)}
          onDismiss={() => setSelectedActivityId(null)}
          joining={joinMutation.isPending}
          visible={Boolean(selectedActivityId) && Boolean(activePreview)}
          bottomInset={0}
        />
      ) : null}

      {toastMessage ? (
        <View style={[styles.toast, { backgroundColor: colors.inverseSurface }]}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.inverseOnSurface }]}>
            {toastMessage}
          </Text>
        </View>
      ) : null}

      <MapLayerSheet
        visible={layersSheetVisible}
        onClose={() => setLayersSheetVisible(false)}
        mapStyle="streets"
        onSelectStyle={() => undefined}
        heatmapEnabled={heatmapEnabled}
        onToggleHeatmap={() => setHeatmapEnabled((prev) => !prev)}
        liveFriendsEnabled={liveFriendsEnabled}
        onToggleLiveFriends={() => setLiveFriendsEnabled((prev) => !prev)}
        isLiveSpontaneous={Boolean(mySpontaneous)}
        onToggleGhostMode={() => void handleToggleGhostMode()}
        ghostModePending={deactivateSpontaneous.isPending}
        showStyleSelector={false}
      />

      <ClusterListSheet
        visible={clusterListVisible}
        entries={clusterEntries}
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
    overflow: 'hidden',
    position: 'relative',
  },
  canvasScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.22,
  },
  heatHalo: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    opacity: 0.22,
    transform: [{ translateX: -48 }, { translateY: -48 }],
  },
  pinsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 4,
  },
  pinWrapper: {
    position: 'absolute',
    transform: [{ translateX: -28 }, { translateY: -28 }],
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
});
