import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { AppIconName } from '../../../shared/components/AppIcon';
import {
  useCommunitiesQuery,
  useToggleCommunityMembershipMutation,
} from '../hooks/useCommunities';
import {
  AppIcon,
  Button,
  CommunityCard,
  EmptyState,
  ExtrolyBrandMark,
  IconButton,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';

type DirectoryTab = 'explore' | 'mine';

const DIRECTORY_TABS = [
  { key: 'explore', label: 'All communities' },
  { key: 'mine', label: 'My groups' },
] as const;

const CATEGORY_FILTERS: Array<{
  slug: string | null;
  label: string;
  icon: AppIconName;
  tint: 'primary' | 'secondary' | 'primaryContainer';
}> = [
  { slug: null, label: 'All', icon: 'apps', tint: 'primaryContainer' },
  { slug: 'sports', label: 'Sports', icon: 'sports_soccer', tint: 'primary' },
  { slug: 'outdoors', label: 'Outdoor', icon: 'landscape', tint: 'secondary' },
  { slug: 'books-film', label: 'Learning', icon: 'menu_book', tint: 'primaryContainer' },
];

export interface CommunitiesDirectoryViewProps {
  /** Render inside Tab 4 (`Groups`) without a back arrow and with bottom tab bar clearance. */
  asTab?: boolean;
  onCreatePress?: () => void;
}

/**
 * Shared Communities / Groups directory matching Stitch `communities/code.html` verbatim.
 */
export function CommunitiesDirectoryView({
  asTab = false,
  onCreatePress,
}: CommunitiesDirectoryViewProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ mine?: string | string[] }>();
  const initialMine = Array.isArray(routeParams.mine) ? routeParams.mine[0] : routeParams.mine;
  const isOffline = useNetworkStore(selectIsOffline);
  const [tab, setTab] = useState<DirectoryTab>(initialMine === 'true' ? 'mine' : 'explore');
  const [categorySlug, setCategorySlug] = useState<string | undefined>();
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const params = useMemo(
    () => ({
      q: debouncedSearch.trim() || undefined,
      categorySlug,
      mine: tab === 'mine',
      limit: 20,
    }),
    [categorySlug, debouncedSearch, tab],
  );
  const communitiesQuery = useCommunitiesQuery(params);
  const membershipMutation = useToggleCommunityMembershipMutation();
  const communities = useMemo(
    () => communitiesQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [communitiesQuery.data],
  );

  useEffect(() => {
    setTab(initialMine === 'true' ? 'mine' : 'explore');
  }, [initialMine]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as Href);
  };

  const openCommunity = (communityId: string) => {
    router.push(`/communities/${communityId}` as Href);
  };

  const topLeftSlot = asTab ? (
    <View style={styles.leftPills}>
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel="Extroly Home"
        onPress={() => router.navigate('/(tabs)' as Href)}
        style={[
          styles.brandChip,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
        ]}
      >
        <ExtrolyBrandMark size={20} accessibilityLabel="Extroly" />
        <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
          EXTROLY
        </Text>
      </Pressable>
      <View
        style={[
          styles.cityChip,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
        ]}
      >
        <AppIcon name="location_on" size={15} color={colors.primary} />
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          Pune
        </Text>
      </View>
    </View>
  ) : (
    <IconButton
      iconName="arrow_back"
      accessibilityLabel="Back"
      surface="neutral"
      onPress={goBack}
      testID="communities-back"
    />
  );

  const topRightSlot = (
    <View style={styles.rightPills}>
      <IconButton
        iconName="notifications"
        accessibilityLabel="Notifications"
        surface="neutral"
        onPress={() => router.push('/notifications' as Href)}
        testID="communities-notifications"
      />
      <IconButton
        iconName="add"
        accessibilityLabel="Start a community"
        surface="neutral"
        onPress={onCreatePress ?? (() => router.push('/communities/create' as Href))}
        testID="communities-create-button"
      />
    </View>
  );

  const renderHeader = (
    <View>
      <TopAppHeader
        variant="illustratedHero"
        illustration="hero_communities"
        heroHeight={208}
        topLeftSlot={topLeftSlot}
        topRightSlot={topRightSlot}
        bottomContent={
          <View style={styles.heroCopy}>
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}
            >
              Communities
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimary }]}>
              Meet like-minded people around shared routines in Pune.
            </Text>
          </View>
        }
        testID="communities-hero"
      />

      <View
        style={[
          styles.sheet,
          {
            marginTop: -20,
            borderTopLeftRadius: radii['2xl'],
            borderTopRightRadius: radii['2xl'],
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <View style={styles.content}>
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search communities..."
            accessibilityLabel="Search Pune communities"
            testID="communities-search"
          />

          <View style={styles.categoryGrid} testID="communities-category-grid">
            {CATEGORY_FILTERS.map((category) => {
              const selected = (categorySlug ?? null) === category.slug;
              const idleColor = colors[category.tint];
              return (
                <Pressable
                  key={category.label}
                  accessible
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${category.label} communities`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setCategorySlug(category.slug ?? undefined)}
                  style={({ pressed }) => [styles.categoryItem, pressed && styles.pressed]}
                  testID={`communities-category-${category.slug ?? 'all'}`}
                >
                  <View
                    style={[
                      styles.categoryIcon,
                      {
                        borderRadius: radii.full,
                        borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                        borderWidth: 1,
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : colors.surfaceContainerLow,
                      },
                    ]}
                  >
                    <AppIcon
                      name={category.icon}
                      size={24}
                      color={selected ? colors.onPrimary : idleColor}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      { color: selected ? colors.primary : colors.onSurface },
                    ]}
                  >
                    {category.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <SegmentedTabPills
            items={DIRECTORY_TABS}
            selectedKey={tab}
            onSelect={setTab}
            testID="communities-directory-tabs"
          />

          <View style={styles.countHeader}>
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {tab === 'mine' ? 'Your communities' : 'All communities'}
            </Text>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
              {`${communities.length} active`}
            </Text>
          </View>

          {communitiesQuery.isError && communities.length > 0 ? (
            <View
              style={[
                styles.retryBanner,
                { borderRadius: radii.lg, backgroundColor: colors.warningContainer },
              ]}
              testID="communities-refresh-error"
            >
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
              >
                Couldn’t refresh. Your saved communities are still here.
              </Text>
              <Button
                label="Retry"
                compact
                variant="tertiary"
                onPress={() => void communitiesQuery.refetch()}
              />
            </View>
          ) : null}

          {isOffline ? (
            <View style={[styles.offlineNote, { backgroundColor: colors.surfaceContainerLow }]}>
              <AppIcon name="wifi_off" size={18} color={colors.onSurfaceVariant} />
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Offline · showing saved communities
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  const emptyState = communitiesQuery.isLoading ? (
    <View style={styles.loadingList}>
      <SkeletonLoader variant="card" count={4} testID="communities-skeleton" />
    </View>
  ) : communitiesQuery.isError ? (
    <EmptyState
      title={isOffline ? 'Your communities are offline' : 'Communities could not load'}
      message={
        isOffline
          ? 'Reconnect to load this list. Previously saved communities will appear here.'
          : 'We could not load Pune communities. Try again.'
      }
      illustration={isOffline ? 'empty_offline' : 'empty_search'}
      primaryActionLabel="Retry"
      onPrimaryAction={() => void communitiesQuery.refetch()}
      testID="communities-load-error"
    />
  ) : tab === 'mine' ? (
    <EmptyState
      title="Your circle starts here"
      message="Join a Pune community to keep its plans and members close."
      illustration="empty_search"
      primaryActionLabel="Explore communities"
      onPrimaryAction={() => setTab('explore')}
      testID="my-communities-empty"
    />
  ) : (
    <EmptyState
      title={debouncedSearch ? 'No communities found' : 'No communities in this category yet'}
      message="Try another interest or clear your search."
      illustration="empty_search"
      primaryActionLabel="Show all communities"
      onPrimaryAction={() => {
        setSearchText('');
        setDebouncedSearch('');
        setCategorySlug(undefined);
      }}
      testID="communities-empty"
    />
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]} testID="screen-SCR-COM-01">
      <FlatList
        data={communities}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CommunityCard
            community={item}
            onPress={() => openCommunity(item.id)}
            onJoinPress={() =>
              membershipMutation.mutate({ community: item, targetJoined: !item.isJoined })
            }
            isJoining={
              membershipMutation.isPending && membershipMutation.variables?.community.id === item.id
            }
            style={[styles.communityCard, { backgroundColor: colors.surfaceContainerLow }]}
            testID={`community-${item.id}`}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={emptyState}
        ListFooterComponent={
          communitiesQuery.isFetchingNextPage ? (
            <View style={styles.footerLoading}>
              <SkeletonLoader variant="card" count={1} />
            </View>
          ) : communitiesQuery.hasNextPage ? (
            <Button
              label="Load more communities"
              variant="secondary"
              onPress={() => void communitiesQuery.fetchNextPage()}
              style={styles.loadMore}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: asTab ? Math.max(96, insets.bottom + 84) : Math.max(28, insets.bottom + 16) },
        ]}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        initialNumToRender={6}
        windowSize={5}
        refreshControl={
          <RefreshControl
            refreshing={communitiesQuery.isRefetching && !communitiesQuery.isFetchingNextPage}
            onRefresh={() => void communitiesQuery.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={() => {
          if (communitiesQuery.hasNextPage && !communitiesQuery.isFetchingNextPage) {
            void communitiesQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.45}
        testID="communities-directory-list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: { flexGrow: 1 },
  leftPills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rightPills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  heroCopy: { gap: 4 },
  sheet: {
    paddingTop: 20,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  categoryIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pressed: { opacity: 0.8 },
  retryBanner: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  offlineNote: {
    minHeight: 34,
    alignSelf: 'flex-start',
    borderRadius: 17,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  loadingList: { paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  communityCard: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    marginBottom: 12,
    marginHorizontal: 16,
  },
  footerLoading: { paddingHorizontal: 16, paddingVertical: 12 },
  loadMore: { alignSelf: 'center', marginVertical: 12 },
});
