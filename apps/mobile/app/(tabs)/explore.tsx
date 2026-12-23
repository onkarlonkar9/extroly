import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TabScreenTransition } from '../../src/shared/components/TabScreenTransition';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import { useRouter, useLocalSearchParams, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ActivitySummary } from '../../src/shared/models/activity';
import {
  ActivityCard,
  AppIcon,
  Button,
  EmptyState,
  ExtrolyBrandMark,
  FilterBottomSheet,
  FilterChip,
  IconButton,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  SortBottomSheet,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { CANONICAL_CATEGORIES } from '../../src/shared/models/categories';
import type {
  ExploreDateWindow,
  ExploreFilterValues,
  ExploreRadiusKm,
  ExploreSort,
  ExploreViewMode,
} from '../../src/shared/models/explore';
import { useExploreFilterStore } from '../../src/features/explore/store/exploreFilterStore';
import { useExploreSearch } from '../../src/features/explore/hooks/useExploreSearch';
import {
  recordRecentExploreSearch,
  SearchSuggestionsSheet,
} from '../../src/features/explore/components/SearchSuggestionsSheet';
import { ChooseCitySheet } from '../../src/features/explore/components/ChooseCitySheet';
import { useToggleSaveMutation } from '../../src/features/discovery/hooks/useToggleSaveMutation';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

// Lazy-load map view - Metro will auto-select .native or .web based on platform
const ExploreMapView = lazy(() => import('../../src/features/map/components/ExploreMapView'));

const VIEW_ITEMS = [
  { key: 'list', label: 'List', iconName: 'list' },
  { key: 'map', label: 'Map', iconName: 'map' },
] as const;

// Note: Map view requires a Development Build with Mapbox native modules
// In Expo Go, tapping "Map" will show a helpful dialog

const DATE_LABELS: Record<ExploreDateWindow, string> = {
  any: 'Anytime',
  today: 'Today',
  tonight: 'Tonight',
  tomorrow: 'Tomorrow',
  weekend: 'This weekend',
  custom: 'Custom dates',
};

const RADIUS_LABELS: Record<ExploreRadiusKm, string> = {
  '2': 'Within 2 km',
  '5': 'Within 5 km',
  '10': 'Within 10 km',
  '15': 'Within 15 km',
  '20': 'Within 20 km',
  city: 'All Pune',
};

const SORT_LABELS: Record<ExploreSort, string> = {
  recommended: 'Recommended',
  soonest: 'Soonest',
  nearest: 'Nearest',
  filling_fast: 'Spots filling fast',
  newest: 'Newest added',
  popular: 'Most popular',
};

function getFirstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isExploreRadius(value: string | undefined): value is ExploreRadiusKm {
  return (
    value === '2' ||
    value === '5' ||
    value === '10' ||
    value === '15' ||
    value === '20' ||
    value === 'city'
  );
}

function createDraftHref(query: string, categorySlug?: string): Href {
  const params = new URLSearchParams();
  if (query.trim()) params.set('title', query.trim().slice(0, 70));
  if (categorySlug) params.set('categorySlug', categorySlug);
  const serialized = params.toString();
  const suffix = serialized ? `?${serialized}` : '';
  return `/activities/create/step-1${suffix}` as Href;
}

function ExploreTabScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    categorySlug?: string | string[];
    radiusKm?: string | string[];
  }>();
  const filterState = useExploreFilterStore();
  const isOffline = useNetworkStore(selectIsOffline);
  const listRef = useRef<FlatList<ActivitySummary> | null>(null);
  const lastFilterSignature = useRef('');
  const lastEntrySignature = useRef('');
  const [searchText, setSearchText] = useState(filterState.q);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [sortSheetVisible, setSortSheetVisible] = useState(false);
  const [suggestionsVisible, setSuggestionsVisible] = useState(false);
  const [chooseCityVisible, setChooseCityVisible] = useState(false);
  const [mapActivated, setMapActivated] = useState(filterState.viewMode === 'map');

  useEffect(() => {
    if (filterState.viewMode === 'map') {
      setMapActivated(true);
    }
  }, [filterState.viewMode]);

  const categoryParam = getFirstParam(params.categorySlug);
  const radiusParam = getFirstParam(params.radiusKm);
  const entrySignature = `${categoryParam ?? ''}|${radiusParam ?? ''}`;

  useEffect(() => {
    if (lastEntrySignature.current === entrySignature) return;
    lastEntrySignature.current = entrySignature;
    if (categoryParam && /^[a-z0-9-]{1,40}$/.test(categoryParam)) {
      filterState.setFilter('categorySlug', categoryParam);
    }
    if (isExploreRadius(radiusParam)) {
      filterState.setFilter('radiusKm', radiusParam);
    }
  }, [categoryParam, entrySignature, filterState, radiusParam]);

  useEffect(() => {
    setSearchText(filterState.q);
  }, [filterState.q]);

  const filters = useMemo<ExploreFilterValues>(
    () => ({
      q: filterState.q,
      categorySlug: filterState.categorySlug,
      dateWindow: filterState.dateWindow,
      fromDate: filterState.fromDate,
      toDate: filterState.toDate,
      radiusKm: filterState.radiusKm,
      costType: filterState.costType,
      vibe: filterState.vibe,
      matchInterests: filterState.matchInterests,
      sort: filterState.sort,
    }),
    [
      filterState.q,
      filterState.categorySlug,
      filterState.dateWindow,
      filterState.fromDate,
      filterState.toDate,
      filterState.radiusKm,
      filterState.costType,
      filterState.vibe,
      filterState.matchInterests,
      filterState.sort,
    ],
  );
  const query = useExploreSearch(filters);
  const savedMutation = useToggleSaveMutation();
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const filterSignature = JSON.stringify(filters);
  const activeFilterCount =
    Number(Boolean(filters.categorySlug)) +
    Number(filters.dateWindow !== 'any') +
    Number(filters.radiusKm !== 'city') +
    Number(filters.costType !== 'all') +
    Number(filters.matchInterests) +
    filters.vibe.length;

  useEffect(() => {
    if (lastFilterSignature.current === '') {
      lastFilterSignature.current = filterSignature;
      return;
    }
    if (lastFilterSignature.current === filterSignature) return;
    lastFilterSignature.current = filterSignature;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filterSignature]);

  const categoryName =
    CANONICAL_CATEGORIES.find((category) => category.slug === filters.categorySlug)?.label ??
    filters.categorySlug;

  const activeChips = [
    ...(filters.q ? [{ key: 'q', label: `Search: ${filters.q}` }] : []),
    ...(filters.categorySlug ? [{ key: 'categorySlug', label: categoryName ?? 'Category' }] : []),
    ...(filters.dateWindow !== 'any'
      ? [
          {
            key: 'dateWindow',
            label:
              filters.dateWindow === 'custom' && filters.fromDate && filters.toDate
                ? `${filters.fromDate} – ${filters.toDate}`
                : DATE_LABELS[filters.dateWindow],
          },
        ]
      : []),
    ...(filters.radiusKm !== 'city'
      ? [{ key: 'radiusKm', label: RADIUS_LABELS[filters.radiusKm] }]
      : []),
    ...(filters.costType !== 'all'
      ? [{ key: 'costType', label: filters.costType === 'free' ? 'Free' : 'Shared cost' }]
      : []),
    ...(filters.matchInterests ? [{ key: 'matchInterests', label: 'My interests' }] : []),
    ...filters.vibe.map((vibe) => ({
      key: `vibe:${vibe}`,
      label: vibe.replaceAll('_', ' '),
    })),
  ];

  const updateSearch = useCallback((value: string) => setSearchText(value), []);
  const commitSearch = useCallback(
    (value: string) => {
      const clean = value.trim().slice(0, 80);
      if (clean) void recordRecentExploreSearch(clean);
      filterState.setFilter('q', clean);
    },
    [filterState],
  );

  const removeChip = (key: string) => {
    if (key === 'q') filterState.setFilter('q', '');
    if (key === 'categorySlug') filterState.setFilter('categorySlug', undefined);
    if (key === 'dateWindow') {
      filterState.applyFilters({
        ...filters,
        dateWindow: 'any',
        fromDate: undefined,
        toDate: undefined,
      });
    }
    if (key === 'radiusKm') filterState.setFilter('radiusKm', 'city');
    if (key === 'costType') filterState.setFilter('costType', 'all');
    if (key === 'matchInterests') filterState.setFilter('matchInterests', false);
    if (key.startsWith('vibe:')) {
      const vibe = key.slice('vibe:'.length);
      filterState.setFilter(
        'vibe',
        filters.vibe.filter((tag) => tag !== vibe),
      );
    }
  };

  const toggleToday = () => {
    filterState.applyFilters({
      ...filters,
      dateWindow: filters.dateWindow === 'today' ? 'any' : 'today',
      fromDate: undefined,
      toDate: undefined,
    });
  };
  const toggleTonight = () => {
    filterState.applyFilters({
      ...filters,
      dateWindow: filters.dateWindow === 'tonight' ? 'any' : 'tonight',
      fromDate: undefined,
      toDate: undefined,
    });
  };
  const toggleWeekend = () => {
    filterState.applyFilters({
      ...filters,
      dateWindow: filters.dateWindow === 'weekend' ? 'any' : 'weekend',
      fromDate: undefined,
      toDate: undefined,
    });
  };
  const toggleFree = () =>
    filterState.setFilter('costType', filters.costType === 'free' ? 'all' : 'free');
  const toggleCategory = (slug?: string) =>
    filterState.setFilter('categorySlug', filters.categorySlug === slug ? undefined : slug);
  const selectViewMode = useCallback(
    (mode: ExploreViewMode) => {
      if (mode === 'map') setMapActivated(true);
      filterState.setViewMode(mode);
    },
    [filterState],
  );

  const openActivity = useCallback(
    (id: string) => router.push(`/activities/${id}` as Href),
    [router],
  );
  const startPlan = () => router.push(createDraftHref(filters.q, filters.categorySlug));
  const retry = () => {
    if (!isOffline) void query.refetch();
  };
  const loadMore = () => {
    if (!isOffline && query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  };

  const renderItem = useCallback<ListRenderItem<ActivitySummary>>(
    ({ item }) => (
      <ActivityCard
        activity={item}
        variant="ExploreResultCard"
        onPress={() => openActivity(item.id)}
        onToggleSave={() => savedMutation.toggle(item)}
        isSaving={savedMutation.isSaving(item.id)}
        style={styles.activityCard}
        testID={`explore-result-${item.id}`}
      />
    ),
    [openActivity, savedMutation],
  );

  const listHeader = (
    <View style={styles.resultsHeader}>
      <Text
        accessibilityLiveRegion="polite"
        style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
        testID="explore-result-count"
      >
        {query.isLoading
          ? 'Finding plans…'
          : `Showing ${items.length} ${items.length === 1 ? 'plan' : 'plans'}`}
      </Text>
      <View style={styles.verifiedTagRow}>
        <AppIcon name="verified" size={14} color={colors.primary} />
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
          Verified hosts
        </Text>
      </View>
    </View>
  );

  const listEmpty = () => {
    if (query.isLoading || (query.isPending && !isOffline)) {
      return <SkeletonLoader variant="card" count={5} testID="explore-skeleton" />;
    }
    if (query.isPending && isOffline) {
      return (
        <EmptyState
          title="You're offline"
          message="Reconnect to load Explore plans. Your search and filters are still here."
          illustration="empty_offline"
          testID="explore-offline-empty"
        />
      );
    }
    if (query.isError) {
      return (
        <EmptyState
          title={isOffline ? 'No saved Explore results yet' : 'Explore could not load'}
          message={
            isOffline
              ? 'Reconnect to search Pune plans. Your search and filters are still here.'
              : 'We could not load plans for this search. Your search and filters are still here.'
          }
          illustration={isOffline ? 'empty_offline' : 'empty_search'}
          primaryActionLabel={isOffline ? undefined : 'Retry'}
          onPrimaryAction={isOffline ? undefined : retry}
          testID="explore-load-error"
        />
      );
    }
    return (
      <EmptyState
        title={filters.q ? `No plans match “${filters.q}”` : 'No plans match these filters'}
        message="Try removing a filter or start this plan yourself."
        illustration="empty_search"
        primaryActionLabel="Clear all filters"
        onPrimaryAction={filterState.resetFilters}
        secondaryActionLabel="Start this plan yourself"
        onSecondaryAction={startPlan}
        testID="explore-empty-results"
      />
    );
  };

  const communityFooter = (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel="Explore Pune communities"
      onPress={() => router.push('/communities' as Href)}
      style={({ pressed }) => [
        styles.communityBanner,
        {
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
          backgroundColor: colors.surfaceContainerLow,
        },
        pressed && styles.pressed,
      ]}
      testID="explore-communities-banner"
    >
      <View style={[styles.communityIcon, { backgroundColor: colors.secondaryContainer }]}>
        <AppIcon name="groups" size={20} color={colors.onSecondaryContainer} />
      </View>
      <View style={styles.communityCopy}>
        <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
          Looking for recurring hobby groups?
        </Text>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Browse Pune Communities
        </Text>
      </View>
      <AppIcon name="arrow_forward" size={18} color={colors.primary} />
    </Pressable>
  );

  const sortTitle = filters.sort === 'recommended' ? 'Sort' : SORT_LABELS[filters.sort];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-EXP-01">
      {filterState.viewMode === 'list' ? (
        <TopAppHeader
          variant="illustratedHero"
          illustration="hero_explore_pune"
          heroHeight={196}
          testID="explore-hero"
          topLeftSlot={
            <View style={styles.heroLeftPills}>
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Go to Home"
                onPress={() => router.push('/(tabs)' as Href)}
                style={({ pressed }) => [
                  styles.brandPill,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
                  pressed && styles.pressed,
                ]}
              >
                <ExtrolyBrandMark size={18} accessibilityLabel="Extroly" />
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  EXTROLY
                </Text>
              </Pressable>
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Choose active city"
                onPress={() => setChooseCityVisible(true)}
                style={({ pressed }) => [
                  styles.compactLocationPill,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
                  pressed && styles.pressed,
                ]}
              >
                <AppIcon name="location_on" size={16} color={colors.primary} />
                <Text
                  numberOfLines={1}
                  style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                >
                  Pune
                </Text>
                <AppIcon name="expand_more" size={16} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
          }
          topRightSlot={
            <View style={styles.heroRightActions}>
              <IconButton
                iconName="notifications"
                accessibilityLabel="Notifications"
                surface="neutral"
                onPress={() => router.push('/notifications' as Href)}
                testID="explore-notifications"
              />
              <IconButton
                iconName="chat_bubble_outline"
                accessibilityLabel="Messages"
                surface="neutral"
                  onPress={() => router.navigate('/(tabs)/inbox' as Href)}
                testID="explore-inbox"
              />
            </View>
          }
          bottomContent={
            <View style={styles.titleRow}>
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={[
                  getTextStyle('headline-sm', fontsLoaded),
                  styles.title,
                  { color: colors.onPrimary },
                ]}
              >
                Explore Pune
              </Text>
              <SegmentedTabPills
                items={VIEW_ITEMS}
                selectedKey={filterState.viewMode}
                onSelect={selectViewMode}
                fullWidth={false}
                style={styles.viewToggle}
                testID="explore-view-toggle"
              />
            </View>
          }
        />
      ) : null}

      {filterState.viewMode === 'list' && (
        <>
          <View
            style={[
              styles.searchSheet,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderBottomColor: colors.outlineVariant,
                borderTopLeftRadius: radii['2xl'],
                borderTopRightRadius: radii['2xl'],
              },
            ]}
          >
        <View style={styles.searchSheetInner}>
          <View style={styles.searchRow}>
            <SearchBar
              value={searchText}
              onChangeText={updateSearch}
              onDebouncedChange={commitSearch}
              debounceMs={300}
              onSubmit={commitSearch}
              placeholder="Search plans, cafes, Baner..."
              accessibilityLabel="Search Pune plans"
              style={styles.searchBarFlex}
              testID="explore-search"
            />
            <IconButton
              iconName="history"
              accessibilityLabel="Recent searches and trending topics"
              surface="neutral"
              onPress={() => setSuggestionsVisible(true)}
              testID="explore-open-suggestions"
            />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickFilters}
          style={[
            styles.quickFilterBar,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderBottomColor: colors.outlineVariant,
            },
          ]}
          testID="explore-quick-filters"
        >
        <FilterChip
          label={`Filters (${activeFilterCount})`}
          selected={activeFilterCount > 0}
          iconName="tune"
          onPress={() => setFilterSheetVisible(true)}
          testID="explore-open-filters"
        />
        <FilterChip
          label={sortTitle}
          selected={filters.sort !== 'recommended'}
          iconName="swap_vert"
          onPress={() => setSortSheetVisible(true)}
          testID="explore-open-sort"
        />
        <FilterChip
          label="Today"
          iconName="event"
          selected={filters.dateWindow === 'today'}
          onPress={toggleToday}
        />
        <FilterChip
          label="Tonight"
          iconName="nights_stay"
          selected={filters.dateWindow === 'tonight'}
          onPress={toggleTonight}
          testID="explore-filter-tonight"
        />
        <FilterChip
          label="Weekend"
          iconName="weekend"
          selected={filters.dateWindow === 'weekend'}
          onPress={toggleWeekend}
          testID="explore-filter-weekend"
        />
        <FilterChip
          label="Free"
          iconName="redeem"
          selected={filters.costType === 'free'}
          onPress={toggleFree}
        />
        <FilterChip
          label="Browse categories"
          iconName="category"
          selected={false}
          onPress={() => router.push('/explore/categories' as Href)}
          testID="explore-browse-categories"
        />
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.categoryFilterBar, { borderBottomColor: colors.outlineVariant }]}
        contentContainerStyle={styles.categoryFilterContent}
        testID="explore-category-filters"
      >
        <FilterChip
          label="All"
          iconName="apps"
          compact
          selected={!filters.categorySlug}
          onPress={() => toggleCategory(undefined)}
          testID="explore-category-all"
        />
        {CANONICAL_CATEGORIES.map((category) => (
          <FilterChip
            key={category.slug}
            label={category.shortLabel}
            iconName={category.iconName}
            compact
            selected={filters.categorySlug === category.slug}
            onPress={() => toggleCategory(category.slug)}
            testID={`explore-category-${category.slug}`}
          />
        ))}
      </ScrollView>
      </View>

          {activeChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.activeChips}
          style={[styles.activeChipBar, { backgroundColor: colors.surfaceContainerLowest }]}
          testID="explore-active-filters"
        >
          {activeChips.map((chip) => (
            <Pressable
              key={chip.key}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Remove ${chip.label} filter`}
              onPress={() => removeChip(chip.key)}
              style={({ pressed }) => [
                styles.activeChip,
                { borderRadius: radii.full, backgroundColor: colors.secondaryContainer },
                pressed && styles.pressed,
              ]}
              testID={`explore-remove-${chip.key.replace(':', '-')}`}
            >
              <Text
                numberOfLines={1}
                style={[
                  getTextStyle('label-md', fontsLoaded),
                  { color: colors.onSecondaryContainer },
                ]}
              >
                {chip.label}
              </Text>
              <AppIcon name="close" size={15} color={colors.onSecondaryContainer} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

          {query.isError && query.data ? (
        <View
          accessibilityRole="alert"
          style={[styles.errorBanner, { backgroundColor: colors.errorContainer }]}
          testID="explore-refresh-error"
        >
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.errorText,
              { color: colors.onErrorContainer },
            ]}
          >
            Couldn’t refresh these results. Your current plans are still shown.
          </Text>
          <Button label="Retry" compact variant="tertiary" onPress={retry} />
        </View>
      ) : null}

          <FlatList
        ref={listRef}
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={
          <View style={styles.listFooter}>
            {query.isFetchingNextPage ? (
              <View style={styles.paginationLoading} testID="explore-pagination-loading">
                <ActivityIndicator size="small" color={colors.primary} />
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Loading more plans
                </Text>
              </View>
            ) : null}
            {communityFooter}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={[
          styles.listContent,
          items.length === 0 && styles.emptyListContent,
          { paddingBottom: Math.max(104, insets.bottom + 84) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isError && !isOffline}
            onRefresh={() => {
              if (!isOffline) void query.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.45}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        initialNumToRender={6}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        testID="explore-results-list"
        style={styles.list}
      />
        </>
      )}

      {/* Map View - Metro auto-selects .native.tsx or .web.tsx */}
      {mapActivated && (
        <View
          style={[styles.mapViewport, filterState.viewMode !== 'map' && { display: 'none' }]}
          pointerEvents={filterState.viewMode === 'map' ? 'auto' : 'none'}
        >
          {filterState.viewMode === 'map' ? (
            <View
              style={[
                styles.mapHeader,
                {
                  paddingTop: insets.top + 8,
                  backgroundColor: colors.surfaceContainerLowest,
                  borderBottomColor: colors.outlineVariant,
                },
              ]}
            >
              <View style={styles.titleRow}>
                <Text
                  accessibilityRole="header"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  style={[
                    getTextStyle('headline-sm', fontsLoaded),
                    styles.title,
                    { color: colors.onSurface },
                  ]}
                >
                  Explore Pune
                </Text>
                <SegmentedTabPills
                  items={VIEW_ITEMS}
                  selectedKey={filterState.viewMode}
                  onSelect={selectViewMode}
                  fullWidth={false}
                  style={styles.viewToggle}
                  testID="explore-view-toggle"
                />
              </View>
            </View>
          ) : null}

          <View style={styles.mapCanvasContainer}>
            <Suspense
              fallback={
                <View style={styles.mapLoading}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              }
            >
              <ExploreMapView
                filters={filters}
                isActive={filterState.viewMode === 'map'}
                onSwitchToList={() => filterState.setViewMode('list')}
                onOpenSearch={() => setSuggestionsVisible(true)}
                hasSearchQuery={Boolean(filters.q)}
                onOpenFilters={() => setFilterSheetVisible(true)}
                activeFilterCount={activeFilterCount}
              />
            </Suspense>
          </View>
        </View>
      )}

      <FilterBottomSheet
        visible={filterSheetVisible}
        filters={filters}
        matchingCount={items.length}
        onClose={() => setFilterSheetVisible(false)}
        onApply={filterState.applyFilters}
      />
      <SortBottomSheet
        visible={sortSheetVisible}
        selectedSort={filters.sort}
        onSelect={(sort) => filterState.setFilter('sort', sort)}
        onClose={() => setSortSheetVisible(false)}
      />
      <SearchSuggestionsSheet
        visible={suggestionsVisible}
        initialQuery={searchText}
        onSelectQuery={(query) => {
          setSearchText(query);
          filterState.setFilter('q', query);
        }}
        onOpenCategories={() => router.push('/explore/categories' as Href)}
        onSelectForYou={() =>
          filterState.applyFilters({
            ...filters,
            matchInterests: true,
            sort: 'recommended',
          })
        }
        onClose={() => setSuggestionsVisible(false)}
      />
      <ChooseCitySheet
        visible={chooseCityVisible}
        onSelectPune={() => setFilterSheetVisible(true)}
        onClose={() => setChooseCityVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  heroLeftPills: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandPill: {
    height: 36,
    paddingHorizontal: 9,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  compactLocationPill: {
    height: 36,
    maxWidth: 144,
    flexShrink: 1,
    minWidth: 0,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  stickyHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  searchSheet: {
    marginTop: -20,
    paddingTop: 14,
  },
  searchSheetInner: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBarFlex: {
    flex: 1,
  },
  titleRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  viewToggle: {
    minWidth: 132,
  },
  quickFilterBar: {
    flexGrow: 0,
    borderBottomWidth: 1,
  },
  quickFilters: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  categoryFilterBar: {
    flexGrow: 0,
    borderBottomWidth: 1,
  },
  categoryFilterContent: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  activeChipBar: {
    flexGrow: 0,
  },
  activeChips: {
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
  },
  activeChip: {
    minHeight: 36,
    maxWidth: 240,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorBanner: {
    minHeight: 52,
    marginHorizontal: 16,
    marginTop: 8,
    paddingLeft: 12,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    flex: 1,
    minWidth: 0,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  resultsHeader: {
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verifiedTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activityCard: {
    width: '100%',
  },
  separator: {
    height: 12,
  },
  listFooter: {
    paddingTop: 20,
    gap: 20,
  },
  paginationLoading: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  communityBanner: {
    minHeight: 84,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  communityIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  mapViewport: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'column',
  },
  mapHeader: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  mapCanvasContainer: {
    flex: 1,
  },
  mapLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
});

export default function ExploreTabScreenTransition(): React.JSX.Element {
  return (
    <TabScreenTransition>
      <ExploreTabScreen />
    </TabScreenTransition>
  );
}
