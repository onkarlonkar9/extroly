import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useExploreSearch } from '../../explore/hooks/useExploreSearch';
import { useExploreFilterStore } from '../../explore/store/exploreFilterStore';
import {
  AppIcon,
  Button,
  EditorialIllustration,
  FilterChip,
  IconButton,
} from '../../../shared/components';
import type { ExploreFilterValues } from '../../../shared/models/explore';
import type { ActivitySummary } from '../../../shared/models/activity';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { MapPin, MapPreview } from '../api/mapApi';
import { PUNE_MAP_BOUNDS, PUNE_MAP_CENTER } from '../mapboxStyle';
import { MapEmptyOverlay } from './MapEmptyOverlay';
import { MapPinMarker } from './MapPinMarker';
import { MapPreviewCard } from './MapPreviewCard';

const WEB_CATEGORY_CHIPS = [
  { slug: undefined, label: 'All' },
  { slug: 'wellness', label: 'Wellness' },
  { slug: 'cafes', label: 'Cafes' },
  { slug: 'sports', label: 'Sports' },
  { slug: 'outdoors', label: 'Outdoors' },
] as const;

function mapPinCoordinates(index: number, total: number): { topPct: number; leftPct: number } {
  const cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, total))));
  const row = Math.floor(index / cols);
  const col = index % cols;
  const rows = Math.max(2, Math.ceil(Math.max(1, total) / cols));
  const jitterX = ((index * 17) % 9) - 4;
  const jitterY = ((index * 13) % 9) - 4;
  const leftPct = Math.min(82, Math.max(12, 16 + ((col + 0.5) / cols) * 68 + jitterX));
  const topPct = Math.min(72, Math.max(20, 22 + ((row + 0.5) / rows) * 46 + jitterY));
  return { topPct, leftPct };
}

function toMapPin(activity: ActivitySummary): MapPin {
  const spotsLeft = Math.max(0, activity.maxParticipants - activity.joinedCount);
  const isFull = spotsLeft === 0 || activity.status === 'FULL';
  const isUrgent = spotsLeft > 0 && spotsLeft <= 2;
  return {
    activityId: activity.id,
    title: activity.title,
    categorySlug: activity.category.slug,
    categoryIcon: activity.category.iconName,
    neighborhoodName: activity.neighborhood.name,
    venueName: activity.venueName,
    venueLat: PUNE_MAP_CENTER[1],
    venueLng: PUNE_MAP_CENTER[0],
    startTime: activity.startTime,
    costLabel: activity.costLabel,
    joinedCount: activity.joinedCount,
    maxParticipants: activity.maxParticipants,
    spotsLeft,
    status: isFull ? 'FULL' : 'PUBLISHED',
    pinBadge: `${activity.costLabel} · ${spotsLeft > 0 ? `${spotsLeft} left` : 'Full'}`,
    isUrgent,
  };
}

function toMapPreview(activity: ActivitySummary): MapPreview {
  const firstName = activity.host.displayName.trim().split(/\s+/)[0] || 'Host';
  return {
    id: activity.id,
    title: activity.title,
    category: activity.category,
    venueName: activity.venueName,
    neighborhoodName: activity.neighborhood.name,
    startTime: activity.startTime,
    costLabel: activity.costLabel,
    joinedCount: activity.joinedCount,
    maxParticipants: activity.maxParticipants,
    hostFirstName: firstName,
    roundedDistanceKm: activity.roundedDistanceKm,
    coverUrl: activity.coverUrl,
    viewerStatus: activity.viewerStatus,
    isSaved: activity.isSaved,
  };
}

/**
 * Interactive Stitch Pune canvas map for web browsers matching `explore_map/code.html`.
 */
export default function ExploreMapView({
  filters,
  onSwitchToList,
}: {
  filters: ExploreFilterValues;
  isActive: boolean;
  onSwitchToList: () => void;
}): React.JSX.Element {
  const router = useRouter();
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const setFilter = useExploreFilterStore((state) => state.setFilter);
  const resetFilters = useExploreFilterStore((state) => state.resetFilters);
  const exploreQuery = useExploreSearch(filters);
  const activities = useMemo(
    () => exploreQuery.data?.pages.flatMap((page) => page.items).slice(0, 16) ?? [],
    [exploreQuery.data],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusLabel, setFocusLabel] = useState<string>('Central Pune · 5 km');

  const selectedActivity = useMemo(
    () =>
      activities.find((item) => item.id === selectedId) ??
      (activities.length > 0 && selectedId === null ? activities[0] : undefined),
    [activities, selectedId],
  );

  const pins = useMemo(() => activities.map(toMapPin), [activities]);

  const recenter = () => {
    const centerLat = ((PUNE_MAP_BOUNDS.ne[1] + PUNE_MAP_BOUNDS.sw[1]) / 2).toFixed(2);
    setFocusLabel(`Centered on Pune (${centerLat}°N)`);
    if (activities[0]) setSelectedId(activities[0].id);
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLow }]}
      testID="explore-map-web-fallback"
    >
      <EditorialIllustration
        name="pune_map_canvas"
        height={640}
        borderRadius={0}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: 0.2 }]} />

      <View style={styles.topOverlay}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {WEB_CATEGORY_CHIPS.map((chip) => (
            <FilterChip
              key={chip.label}
              label={chip.label}
              selected={filters.categorySlug === chip.slug}
              onPress={() => setFilter('categorySlug', chip.slug)}
            />
          ))}
        </ScrollView>

        <View
          style={[
            styles.viewportPill,
            elevation.level1,
            {
              borderRadius: radii.full,
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <AppIcon name="location_on" size={16} color={colors.primary} />
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}>
            {focusLabel}
          </Text>
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Switch to list view"
            onPress={onSwitchToList}
            style={({ pressed }) => [styles.listShortcut, pressed && styles.pressed]}
          >
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
              List
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.pinsLayer} pointerEvents="box-none">
        {pins.map((pin, index) => {
          const coords = mapPinCoordinates(index, pins.length);
          const isSelected = selectedActivity?.id === pin.activityId;
          return (
            <View
              key={pin.activityId}
              style={[styles.pinWrapper, { top: `${coords.topPct}%`, left: `${coords.leftPct}%` }]}
            >
              <MapPinMarker
                pin={pin}
                selected={isSelected}
                onPress={() => setSelectedId(pin.activityId)}
              />
            </View>
          );
        })}
      </View>

      <View style={styles.recenterWrapper}>
        <IconButton
          iconName="my_location"
          accessibilityLabel="Recenter Pune map"
          surface="neutral"
          onPress={recenter}
          testID="explore-map-recenter"
        />
      </View>

      {activities.length === 0 && !exploreQuery.isLoading ? (
        <View style={styles.emptyWrapper}>
          <MapEmptyOverlay
            onZoomOut={resetFilters}
            onCreatePlan={() => router.push('/activities/create/step-1' as Href)}
          />
        </View>
      ) : selectedActivity ? (
        <View style={styles.previewWrapper}>
          <MapPreviewCard
            preview={toMapPreview(selectedActivity)}
            loading={false}
            error={false}
            onClose={() => setSelectedId(activities[0]?.id ?? null)}
            onRetry={() => void exploreQuery.refetch()}
            onViewPlan={(activityId) => router.push(`/activities/${activityId}` as Href)}
          />
        </View>
      ) : (
        <View style={styles.fallbackActions}>
          <Button label="Switch to List View" onPress={onSwitchToList} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  topOverlay: {
    paddingTop: 12,
    paddingHorizontal: 16,
    gap: 10,
    zIndex: 4,
  },
  chipsRow: {
    gap: 8,
  },
  viewportPill: {
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listShortcut: {
    marginLeft: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pinsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2,
  },
  pinWrapper: {
    position: 'absolute',
    transform: [{ translateX: -54 }, { translateY: -16 }],
  },
  recenterWrapper: {
    position: 'absolute',
    right: 16,
    bottom: 204,
    zIndex: 5,
  },
  previewWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    zIndex: 5,
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    zIndex: 5,
  },
  fallbackActions: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    alignItems: 'center',
    zIndex: 5,
  },
  pressed: {
    opacity: 0.78,
  },
});
