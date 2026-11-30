import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { AppIconName } from '../../src/shared/components/AppIcon';
import {
  useCommunitiesQuery,
  useToggleCommunityMembershipMutation,
} from '../../src/features/communities/hooks/useCommunities';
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
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

type DirectoryTab = 'explore' | 'mine';

const DIRECTORY_TABS = [
  { key: 'explore', label: 'Explore Seed' },
  { key: 'mine', label: 'My Communities' },
] as const;

const CATEGORY_FILTERS: Array<{ slug: string | null; label: string; icon: AppIconName }> = [
  { slug: null, label: 'All', icon: 'groups' },
  { slug: 'sports', label: 'Sports', icon: 'sports_tennis' },
  { slug: 'outdoors', label: 'Outdoors', icon: 'forest' },
  { slug: 'books-film', label: 'Learning', icon: 'menu_book' },
  { slug: 'creative', label: 'Creative', icon: 'palette' },
  { slug: 'cafes', label: 'Cafes', icon: 'local_cafe' },
];

export default function CommunitiesDirectoryScreen(): React.JSX.Element {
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

  const renderHeader = (
    <View>
      <TopAppHeader
        variant="illustratedHero"
        illustration="hero_communities"
        heroHeight={208}
        topLeftSlot={
          <IconButton
            iconName="arrow_back"
            accessibilityLabel="Back"
            surface="neutral"
            onPress={goBack}
            testID="communities-back"
          />
        }
        topRightSlot={
          <View style={[styles.brandPill, { backgroundColor: colors.surfaceContainerLowest }]}>
            <ExtrolyBrandMark size={22} accessibilityLabel="Extroly" />
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Pune circles
            </Text>
          </View>
        }
        bottomContent={
          <View style={styles.heroCopy}>
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}
            >
              Find your people
            </Text>
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onPrimary }]}>
              Good plans grow into good circles.
            </Text>
          </View>
        }
        testID="communities-hero"
      />

      <View
        style={[
          styles.sheet,
          {
            marginTop: -22,
            borderTopLeftRadius: radii['2xl'],
            borderTopRightRadius: radii['2xl'],
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <View style={styles.content}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Pune communities
          </Text>
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search communities or interests"
            accessibilityLabel="Search Pune communities"
            testID="communities-search"
          />

          <View style={styles.categoryGrid} testID="communities-category-grid">
            {CATEGORY_FILTERS.map((category) => {
              const selected = (categorySlug ?? null) === category.slug;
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
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : colors.surfaceContainerLow,
                      },
                    ]}
                  >
                    <AppIcon
                      name={category.icon}
                      size={20}
                      color={selected ? colors.onPrimary : colors.primary}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: selected ? colors.primary : colors.onSurfaceVariant },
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
      primaryActionLabel="Explore seed communities"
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
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-COM-01">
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
            style={[styles.communityCard, { backgroundColor: colors.surfaceContainerLowest }]}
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
          { paddingBottom: Math.max(28, insets.bottom + 16) },
        ]}
        showsVerticalScrollIndicator={false}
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
  heroCopy: { gap: 5 },
  brandPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheet: {
    paddingTop: 26,
    paddingBottom: 20,
    overflow: 'hidden',
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryItem: {
    width: '23%',
    minWidth: 48,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  categoryIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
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
  loadingList: { paddingHorizontal: 20, paddingVertical: 8, gap: 10 },
  communityCard: { width: '100%', maxWidth: 640, alignSelf: 'center', marginBottom: 12 },
  footerLoading: { paddingHorizontal: 20, paddingVertical: 12 },
  loadMore: { alignSelf: 'center', marginVertical: 12 },
});
