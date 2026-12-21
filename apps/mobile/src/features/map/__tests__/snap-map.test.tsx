import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../shared/theme';
import { apiClient } from '../../../shared/api/client';
import { mapApi, type ActivityPreview } from '../api/mapApi';
import { CANONICAL_MAP_CATEGORIES, resolveMapCategory } from '../mapboxStyle';
import { SnapchatStyleClusterPin, SnapchatStylePin } from '../components/SnapchatStylePin';
import { SnapMapPreviewCard } from '../components/SnapMapPreviewCard';
import { MapCategoryChips } from '../components/MapCategoryChips';
import { MapControlPanel } from '../components/MapControlPanel';
import { MapEmptyOverlay } from '../components/MapEmptyOverlay';
import { MapLiveDock } from '../components/MapLiveDock';
import { MapLayerSheet } from '../components/MapLayerSheet';
import { VenueLocationMap } from '../components/VenueLocationMap';

let latestPanConfig: {
  onUpdate?: (event: { translationY: number }) => void;
  onDeactivate?: (event: {
    translationY: number;
    velocityY: number;
    canceled: boolean;
  }) => void;
} = {};

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));

jest.mock('react-native-gesture-handler', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const builder = () => ({
    onUpdate: () => builder(),
    onEnd: () => builder(),
  });
  return {
    Gesture: { Pan: () => builder() },
    usePanGesture: (config: typeof latestPanConfig) => {
      latestPanConfig = config;
      return { config };
    },
    GestureDetector: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(ReactActual.Fragment, null, children),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (Comp: unknown) => Comp },
    useSharedValue: (init: number) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    withSpring: (v: number, _cfg?: unknown, cb?: (finished: boolean) => void) => {
      cb?.(true);
      return v;
    },
    withTiming: (v: number, _cfg?: unknown, cb?: (finished: boolean) => void) => {
      cb?.(true);
      return v;
    },
  };
});

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider fontsLoaded>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

const basePreview: ActivityPreview = {
  id: 'act-kp-coffee',
  title: 'Morning Pour Over & Reading Club',
  categorySlug: 'cafes',
  categoryName: 'Cafes',
  categoryColor: '#D97706',
  categoryIcon: 'local_cafe',
  venueName: 'Third Wave Coffee',
  neighborhoodName: 'Koregaon Park',
  startTime: '2026-12-21T04:30:00.000Z',
  participantCount: 4,
  maxParticipants: 6,
  spotsLeft: 2,
  costLabel: 'Free',
  isPaidExperience: false,
  costAmountInr: null,
  joinMode: 'OPEN',
  isUrgent: true,
  hostFirstName: 'Priya',
  roundedDistanceKm: 1.5,
  coverUrl: 'cover_cafes',
  viewerStatus: 'NONE',
  isSaved: false,
  conversationId: null,
  participantPreviews: [{ userId: 'u-1', displayName: 'Priya', photoUrl: null }],
};

describe('Snapchat-Style Map Components & Contracts', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('aligns canonical Pune DB category slugs cleanly with colors and icons', () => {
    const slugs = CANONICAL_MAP_CATEGORIES.map((c) => c.slug);
    expect(slugs).toEqual([
      'sports',
      'cafes',
      'outdoors',
      'wellness',
      'board-games',
      'creative',
      'books-film',
      'tech-social',
    ]);
    expect(resolveMapCategory('tech-social').icon).toBe('bolt');
    expect(resolveMapCategory('cafes').icon).toBe('local_cafe');
  });

  it('maps preview API metadata including joinRule, isPaidExperience, spotsLeft, and participants', async () => {
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      id: 'act-1',
      title: 'Sunday Trail Hike',
      category: { slug: 'outdoors', name: 'Outdoors', iconName: 'forest' },
      venueName: 'Vetal Tekdi Gate',
      neighborhoodName: 'Kothrud',
      startTime: '2026-12-21T02:00:00.000Z',
      joinRule: 'APPROVAL_REQUIRED',
      isPaidExperience: true,
      costAmountInr: 199,
      costLabel: 'Est. ₹199 split',
      joinedCount: 5,
      maxParticipants: 8,
      spotsLeft: 3,
      hostFirstName: 'Rohan',
      roundedDistanceKm: 2,
      coverUrl: 'cover_outdoors',
      viewerStatus: 'JOINED',
      isSaved: true,
      conversationId: 'conv-42',
      participantPreviews: [{ userId: 'u-2', displayName: 'Rohan', photoUrl: null }],
    });

    const mapped = await mapApi.preview('act-1');
    expect(mapped.joinMode).toBe('APPROVAL_REQUIRED');
    expect(mapped.isPaidExperience).toBe(true);
    expect(mapped.spotsLeft).toBe(3);
    expect(mapped.conversationId).toBe('conv-42');
    expect(mapped.participantPreviews).toHaveLength(1);
  });

  it('renders SnapchatStylePin and SnapchatStyleClusterPin with canonical counts and mix dots', async () => {
    await render(
      <TestHost>
        <SnapchatStylePin
          categorySlug="sports"
          timeLabel="2h"
          isUrgent
          spotsLeft={2}
          totalSpots={8}
          selected
          viewerStatus="JOINED"
        />
        <SnapchatStyleClusterPin count={18} categoryMix={['cafes', 'sports', 'wellness']} />
      </TestHost>,
    );

    expect(screen.getByText('2h')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });

  it('renders formatted schedule and switches CTA across viewer statuses on SnapMapPreviewCard', async () => {
    const onQuickJoin = jest.fn();
    const onOpenChat = jest.fn();
    const onViewFull = jest.fn();
    const onDismiss = jest.fn();

    const rendered = await render(
      <TestHost>
        <SnapMapPreviewCard
          activity={basePreview}
          onQuickJoin={onQuickJoin}
          onOpenChat={onOpenChat}
          onViewFull={onViewFull}
          onDismiss={onDismiss}
          visible
        />
      </TestHost>,
    );

    // Does not leak raw ISO timestamp string
    expect(screen.queryByText(basePreview.startTime)).toBeNull();
    expect(screen.getByText('Quick Join')).toBeTruthy();
    expect(screen.getByText('Only 2 spots left')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('map-preview-primary-action'));
    expect(onQuickJoin).toHaveBeenCalledTimes(1);

    await rendered.rerender(
      <TestHost>
        <SnapMapPreviewCard
          activity={{ ...basePreview, viewerStatus: 'JOINED', conversationId: 'conv-1' }}
          onQuickJoin={onQuickJoin}
          onOpenChat={onOpenChat}
          onViewFull={onViewFull}
          onDismiss={onDismiss}
          visible
        />
      </TestHost>,
    );

    expect(screen.getByText('Open Chat')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('map-preview-primary-action'));
    expect(onOpenChat).toHaveBeenCalledTimes(1);

    // Swipe up opens full plan details
    latestPanConfig.onUpdate?.({ translationY: -100 });
    latestPanConfig.onDeactivate?.({ translationY: -110, velocityY: -600, canceled: false });
    expect(onViewFull).toHaveBeenCalledTimes(1);

    // Swipe down dismisses preview card after exit timing completes
    latestPanConfig.onUpdate?.({ translationY: 110 });
    latestPanConfig.onDeactivate?.({ translationY: 120, velocityY: 500, canceled: false });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders MapLiveDock and MapLayerSheet interactive controls', async () => {
    const onSelectUser = jest.fn();
    const onPressGhostOrLive = jest.fn();
    const onSelectStyle = jest.fn();

    const rendered = await render(
      <TestHost>
        <MapLiveDock
          spontaneousUsers={[
            {
              id: 'sp-1',
              userId: 'u-live',
              displayName: 'Meera Joshi',
              avatarUrl: null,
              neighborhoodId: 'nb-kp',
              neighborhoodName: 'Koregaon Park',
              lat: 18.536,
              lng: 73.894,
              status: 'ACTIVE',
              moodTag: 'coffee',
              durationMinutes: 60,
              note: 'Working at Blue Tokai',
              expiresAt: '2026-12-21T08:00:00.000Z',
            },
          ]}
          selectedUserId={null}
          onSelectUser={onSelectUser}
          isLive={false}
          onPressGhostOrLive={onPressGhostOrLive}
          inViewCount={7}
          onPressInView={jest.fn()}
        />
      </TestHost>,
    );

    await fireEvent.press(await screen.findByTestId('map-live-ghost-pill'));
    expect(onPressGhostOrLive).toHaveBeenCalledTimes(1);

    await fireEvent.press(await screen.findByTestId('map-live-user-u-live'));
    expect(onSelectUser).toHaveBeenCalledTimes(1);

    await rendered.rerender(
      <TestHost>
        <MapLayerSheet
          visible
          onClose={jest.fn()}
          mapStyle="streets"
          onSelectStyle={onSelectStyle}
          heatmapEnabled
          onToggleHeatmap={jest.fn()}
          liveFriendsEnabled
          onToggleLiveFriends={jest.fn()}
          isLiveSpontaneous={false}
          onToggleGhostMode={jest.fn()}
        />
      </TestHost>,
    );

    await fireEvent.press(await screen.findByTestId('map-style-satelliteStreets'));
    expect(onSelectStyle).toHaveBeenCalledWith('satelliteStreets');
  });

  it('renders Search/Filter map pills, zoom capsule, and non-overflowing empty overlay actions', async () => {
    const onOpenSearch = jest.fn();
    const onOpenFilters = jest.fn();
    const onZoomOut = jest.fn();
    const onCreatePlan = jest.fn();
    const onZoomIn = jest.fn();

    await render(
      <TestHost>
        <MapCategoryChips
          categories={CANONICAL_MAP_CATEGORIES}
          selectedCategories={[]}
          onToggleCategory={jest.fn()}
          onOpenSearch={onOpenSearch}
          onOpenFilters={onOpenFilters}
          activeFilterCount={2}
        />
        <MapControlPanel
          onRecenter={jest.fn()}
          onCurrentLocation={jest.fn()}
          onOpenLayers={jest.fn()}
          onZoomIn={onZoomIn}
          onZoomOut={jest.fn()}
        />
        <MapEmptyOverlay
          onZoomOut={onZoomOut}
          onCreatePlan={onCreatePlan}
          hasActiveFilters
        />
      </TestHost>,
    );

    await fireEvent.press(await screen.findByTestId('explore-map-search'));
    await fireEvent.press(await screen.findByTestId('explore-map-open-filters'));
    await fireEvent.press(await screen.findByTestId('map-zoom-in'));
    await fireEvent.press(await screen.findByTestId('map-empty-zoom-out'));
    await fireEvent.press(await screen.findByTestId('map-empty-create-plan'));

    expect(onOpenSearch).toHaveBeenCalledTimes(1);
    expect(onOpenFilters).toHaveBeenCalledTimes(1);
    expect(onZoomIn).toHaveBeenCalledTimes(1);
    expect(onZoomOut).toHaveBeenCalledTimes(1);
    expect(onCreatePlan).toHaveBeenCalledTimes(1);
  });

  it('renders VenueLocationMap with real venue label', async () => {
    await render(
      <TestHost>
        <VenueLocationMap
          latitude={18.5165}
          longitude={73.8389}
          label="Deccan Gymkhana"
          categorySlug="sports"
          testID="directions-venue-preview"
        />
      </TestHost>,
    );

    expect(screen.getByTestId('directions-venue-preview')).toBeTruthy();
    expect(screen.getByText('Deccan Gymkhana')).toBeTruthy();
  });
});
