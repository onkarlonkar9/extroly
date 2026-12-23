import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabScreenTransition } from '../../src/shared/components/TabScreenTransition';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import type { DiscoveryRadiusKm } from '@extroly/contracts';
import { useHomeFeed, homeQueryKeys } from '../../src/features/home/hooks/useHomeFeed';
import { useToggleCommunityMembershipMutation } from '../../src/features/communities/hooks/useCommunities';
import { NeighborhoodPickerSheet } from '../../src/features/home/components/NeighborhoodPickerSheet';
import { useHomeTabPressStore } from '../../src/features/home/store/homeTabPress.store';
import { useExploreFilterStore } from '../../src/features/explore/store/exploreFilterStore';
import { useOwnProfileQuery } from '../../src/features/profile/hooks/useProfileQueries';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import { useToggleSaveMutation } from '../../src/features/discovery/hooks/useToggleSaveMutation';
import {
  sumUnreadConversations,
  useConversationsQuery,
} from '../../src/features/messaging/hooks/useConversations';
import {
  ActivityCard,
  AppIcon,
  Avatar,
  Button,
  CommunityCard,
  EmptyState,
  ExtrolyBrandMark,
  IconButton,
  SectionHeader,
  SearchBar,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import type { ActivityCategorySummary } from '../../src/shared/models/activity';
import { CANONICAL_CATEGORIES } from '../../src/shared/models/categories';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function categoryForSlug(
  categories: ActivityCategorySummary[],
  slug: string,
): ActivityCategorySummary | undefined {
  return categories.find((category) => category.slug === slug);
}

function HomeTabScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const horizontalCardWidth = Math.min(340, Math.max(276, windowWidth - 52));
  const router = useRouter();
  const queryClient = useQueryClient();
  const communityMembershipMutation = useToggleCommunityMembershipMutation();
  const savedMutation = useToggleSaveMutation();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const insets = useSafeAreaInsets();
  const profileQuery = useOwnProfileQuery();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const isOffline = useNetworkStore(selectIsOffline);
  const tabPressCount = useHomeTabPressStore((state) => state.pressCount);
  const lastTabPressCount = useRef(tabPressCount);
  const profileNeighborhoodId = profileQuery.data?.neighborhood?.id;
  const profileRadius = profileQuery.data?.discoveryRadiusKm;
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState<string | undefined>();
  const [selectedRadius, setSelectedRadius] = useState<DiscoveryRadiusKm | undefined>();
  const [neighborhoodSheetVisible, setNeighborhoodSheetVisible] = useState(false);

  useEffect(() => {
    setSelectedNeighborhoodId(profileNeighborhoodId);
  }, [profileNeighborhoodId]);

  useEffect(() => {
    setSelectedRadius(profileRadius);
  }, [profileRadius]);

  const activeNeighborhoodId = selectedNeighborhoodId ?? profileNeighborhoodId;
  const activeRadius = selectedRadius ?? profileRadius ?? 5;
  const homeQuery = useHomeFeed(activeNeighborhoodId, activeRadius, Boolean(profileQuery.data));
  const conversationsQuery = useConversationsQuery('', Boolean(profileQuery.data));
  const unreadMessagesCount = useMemo(
    () => sumUnreadConversations(conversationsQuery.data?.pages),
    [conversationsQuery.data?.pages],
  );
  const heroHostPreview = useMemo(() => {
    const source = [
      ...(homeQuery.data?.todayPlans ?? []),
      ...(homeQuery.data?.recommendedPlans ?? []),
    ];
    const seen = new Set<string>();
    const hosts: { id: string; name: string; avatarUrl: string | null }[] = [];
    for (const plan of source) {
      const hostName = plan.host.displayName.trim();
      if (!hostName || seen.has(hostName)) continue;
      seen.add(hostName);
      hosts.push({
        id: hostName,
        name: hostName,
        avatarUrl: plan.host.avatarUrl,
      });
      if (hosts.length >= 3) break;
    }
    return hosts;
  }, [homeQuery.data?.recommendedPlans, homeQuery.data?.todayPlans]);
  const neighborhoodName = activeNeighborhoodId
    ? (neighborhoodsQuery.data?.find((item) => item.id === activeNeighborhoodId)?.name ??
      (profileQuery.data?.neighborhood?.id === activeNeighborhoodId
        ? profileQuery.data.neighborhood.name
        : 'Pune'))
    : (profileQuery.data?.neighborhood?.name ?? 'Pune');
  const categories = homeQuery.data?.categories ?? [];
  const profileFirstName = profileQuery.data?.displayName.trim().split(/\s+/)[0];
  const feedKey = homeQueryKeys.feed(activeNeighborhoodId, activeRadius);

  const sortedCategories = useMemo(
    () =>
      CANONICAL_CATEGORIES.map((preset) => ({
        ...preset,
        label: preset.shortLabel,
        category: categoryForSlug(categories, preset.slug),
      })),
    [categories],
  );

  useEffect(() => {
    if (lastTabPressCount.current === tabPressCount) return;
    lastTabPressCount.current = tabPressCount;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    void queryClient.refetchQueries({ queryKey: feedKey, type: 'active', stale: true });
  }, [feedKey, queryClient, tabPressCount]);

  const openExplore = (params?: Record<string, string>) => {
    if (params?.categorySlug) {
      useExploreFilterStore.getState().setFilter('categorySlug', params.categorySlug);
    }
    if (params?.radiusKm && ['2', '5', '10', '15', '20', 'city'].includes(params.radiusKm)) {
      useExploreFilterStore
        .getState()
        .setFilter('radiusKm', params.radiusKm as '2' | '5' | '10' | '15' | '20' | 'city');
    }
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    router.push(`/(tabs)/explore${query}` as Href);
  };

  const openActivity = (activityId: string) => {
    router.push(`/activities/${activityId}` as Href);
  };

  const refreshFeed = () => {
    void queryClient.invalidateQueries({ queryKey: feedKey, refetchType: 'active' });
  };

  const renderActivitySection = (
    title: string,
    items: NonNullable<typeof homeQuery.data>['recommendedPlans'],
    testID: string,
    horizontal = false,
  ) => {
    if (items.length === 0) return null;
    const cards = items
      .slice(0, 5)
      .map((activity) => (
        <ActivityCard
          key={activity.id}
          activity={activity}
          variant="HomeFeedRow"
          onPress={() => openActivity(activity.id)}
          onToggleSave={() => savedMutation.toggle(activity)}
          isSaving={savedMutation.isSaving(activity.id)}
          style={horizontal ? [styles.horizontalActivityCard, { width: horizontalCardWidth }] : undefined}
          testID={`${testID}-${activity.id}`}
        />
      ));

    return (
      <View style={styles.section} testID={testID}>
        <SectionHeader title={title} onActionPress={() => openExplore()} />
        {horizontal ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalCards}
          >
            {cards}
          </ScrollView>
        ) : (
          <View style={styles.verticalCards}>{cards}</View>
        )}
      </View>
    );
  };

  const showFirstLoad = !homeQuery.data && (homeQuery.isLoading || profileQuery.isLoading);
  const showProfileFailure = !profileQuery.data && profileQuery.isError;
  const todayPlans = homeQuery.data?.todayPlans ?? [];
  const nearbyPlans = homeQuery.data?.nearbyPlans ?? [];
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-HOME-01">
      <ScrollView
        ref={scrollRef}
        testID="home-feed-scroll"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={homeQuery.isRefetching && !homeQuery.isError}
            onRefresh={refreshFeed}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(96, insets.bottom + 84) },
]}
        >
        <TopAppHeader
          variant="illustratedHero"
          illustration="hero_home_pune"
          heroHeight={268}
          testID="home-hero"
          topLeftSlot={
            <View style={styles.heroLeftPills}>
              <View
                style={[
                  styles.brandPill,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
                ]}
              >
                <ExtrolyBrandMark size={16} accessibilityLabel="Extroly" />
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  EXTROLY
                </Text>
              </View>
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel={`Choose neighborhood. Pune, ${neighborhoodName}`}
                onPress={() => setNeighborhoodSheetVisible(true)}
                style={({ pressed }) => [
                  styles.locationPill,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
                  pressed && styles.pressed,
                ]}
                testID="home-neighborhood-open"
              >
                <AppIcon name="location_on" size={15} color={colors.primary} />
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    styles.locationLabel,
                    { color: colors.onSurface },
                  ]}
                >
                  {neighborhoodName}
                </Text>
                <AppIcon name="expand_more" size={15} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
          }
          topRightSlot={
            <View style={styles.heroRightActions}>
              <View style={styles.notificationButton}>
                <IconButton
                  iconName="notifications"
                  accessibilityLabel={
                    (homeQuery.data?.unreadNotificationsCount ?? 0) > 0
                      ? `Notifications, ${homeQuery.data?.unreadNotificationsCount} unread`
                      : 'Notifications'
                  }
                  surface="neutral"
                  onPress={() => router.push('/notifications' as Href)}
                  testID="home-notifications"
                />
                {(homeQuery.data?.unreadNotificationsCount ?? 0) > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.notificationDot,
                      { backgroundColor: colors.error, borderColor: colors.surfaceContainerLowest },
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.notificationButton}>
                <IconButton
                  iconName="chat_bubble_outline"
                  accessibilityLabel={
                    unreadMessagesCount > 0
                      ? `Messages, ${unreadMessagesCount} unread`
                      : 'Messages'
                  }
                  surface="neutral"
                  onPress={() => router.navigate('/(tabs)/inbox' as Href)}
                  testID="home-inbox"
                />
                {unreadMessagesCount > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.notificationDot,
                      {
                        backgroundColor: colors.primaryContainer,
                        borderColor: colors.surfaceContainerLowest,
                      },
                    ]}
                  />
                ) : null}
              </View>
            </View>
          }
          bottomContent={
            <View style={styles.greetingRow}>
              <View style={styles.greeting}>
                <Text
                  accessibilityRole="header"
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.84}
                  style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onPrimary }]}
                >
                  {profileFirstName ? `${getGreeting()}, ${profileFirstName}` : 'Hello Pune,'}
                </Text>
                <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onPrimary }]}>
                  Join Various Plans & Communities
                </Text>
              </View>
              {heroHostPreview.length > 0 ? (
                <View style={styles.heroAvatarStack} testID="home-hero-host-avatars">
                  {heroHostPreview.map((person, index) => (
                    <View
                      key={person.id}
                      style={[
                        styles.heroAvatarItem,
                        index > 0 && styles.heroAvatarOverlap,
                      ]}
                    >
                      <Avatar
                        name={person.name}
                        uri={person.avatarUrl}
                        size={36}
                        borderWidth={2}
                        borderColor={colors.surfaceContainerLowest}
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          }
        />

        <View
          style={[
            styles.sheet,
            {
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
              backgroundColor: colors.surfaceContainerLowest,
            },
          ]}
        >
          <View style={styles.content}>
            <View style={styles.searchSection}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Find your next plan
              </Text>
              <SearchBar
                value=""
                editable={false}
                onPressLaunch={() => openExplore()}
                placeholder="Search plans, cafes, Baner..."
                testID="home-search"
              />
            </View>

            <ScrollView
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.categoryScroll}
              contentContainerStyle={styles.categoryGrid}
              testID="home-category-grid"
            >
              {sortedCategories.map((item) => {
                const iconColor =
                  item.tone === 'warning'
                    ? colors.tertiary
                    : item.tone === 'secondary'
                      ? colors.secondary
                      : item.tone === 'success'
                        ? colors.success
                        : colors.primary;
                return (
                  <Pressable
                    key={item.slug}
                    accessible
                    accessibilityRole="button"
                    accessibilityLabel={`Explore ${item.category?.name ?? item.label}`}
                    onPress={() => openExplore({ categorySlug: item.slug })}
                    style={({ pressed }) => [styles.categoryItem, pressed && styles.pressed]}
                    testID={`home-category-${item.slug}`}
                  >
                    <View
                      style={[
                        styles.categoryIcon,
                        {
                          backgroundColor: colors.surfaceContainerLow,
                          borderColor: colors.outlineVariant,
                          borderRadius: radii.full,
                        },
                      ]}
                    >
                      <AppIcon name={item.iconName} size={24} color={iconColor} />
                    </View>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.quickAccessRow} testID="home-quick-access">
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Open I'm Free spontaneous feed"
                onPress={() => router.push('/spontaneous' as Href)}
                style={({ pressed }) => [
                  styles.quickPill,
                  {
                    backgroundColor: colors.primaryContainer,
                    borderRadius: radii.full,
                  },
                  pressed && styles.pressed,
                ]}
                testID="home-spontaneous-pill"
              >
                <AppIcon name="bolt" size={15} color={colors.onPrimary} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    styles.quickPillLabel,
                    { color: colors.onPrimary },
                  ]}
                >
                  I'm Free right now
                </Text>
              </Pressable>
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Discover people nearby"
                onPress={() => router.push('/people/search' as Href)}
                style={({ pressed }) => [
                  styles.quickPill,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderWidth: 1,
                    borderRadius: radii.full,
                  },
                  pressed && styles.pressed,
                ]}
                testID="home-people-pill"
              >
                <AppIcon name="group" size={15} color={colors.primary} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    styles.quickPillLabel,
                    { color: colors.onSurface },
                  ]}
                >
                  Meet neighbors
                </Text>
              </Pressable>
            </View>

            {homeQuery.isError && homeQuery.data ? (
              <View
                style={[
                  styles.retryBanner,
                  { backgroundColor: colors.warningContainer, borderRadius: radii.md },
                ]}
                testID="home-refresh-error"
              >
                <Text
                  style={[
                    getTextStyle('body-sm', fontsLoaded),
                    styles.retryText,
                    { color: colors.onWarningContainer },
                  ]}
                >
                  Couldn’t refresh. Your saved feed stays here.
                </Text>
                <Button label="Retry" compact variant="tertiary" onPress={refreshFeed} />
              </View>
            ) : null}

            {showFirstLoad ? (
              <View style={styles.loadingSection}>
                <SkeletonLoader variant="card" count={4} testID="home-feed-skeleton" />
              </View>
            ) : null}

            {showProfileFailure ? (
              <EmptyState
                title={isOffline ? 'Connect to load your Home feed' : 'Home could not load'}
                message={
                  isOffline
                    ? 'Your neighborhood preference is not available offline yet. Reconnect and try again.'
                    : 'We could not load your profile. Try again in a moment.'
                }
                illustration={isOffline ? 'empty_offline' : 'empty_search'}
                primaryActionLabel="Retry"
                onPrimaryAction={() => void profileQuery.refetch()}
                testID="home-profile-error"
              />
            ) : null}

            {!showFirstLoad && !showProfileFailure && homeQuery.isError && !homeQuery.data ? (
              <EmptyState
                title={isOffline ? 'Your feed is offline' : 'Home could not load'}
                message={
                  isOffline
                    ? 'Reconnect to load plans for your neighborhood.'
                    : 'We could not load plans for this neighborhood. Try again.'
                }
                illustration={isOffline ? 'empty_offline' : 'empty_search'}
                primaryActionLabel="Retry"
                onPrimaryAction={refreshFeed}
                testID="home-feed-error"
              />
            ) : null}

            {!showFirstLoad && !showProfileFailure && homeQuery.data ? (
              <>
                {renderActivitySection('Happening Today', todayPlans, 'home-today', true)}
                {renderActivitySection(
                  'Recommended for You',
                  homeQuery.data.recommendedPlans,
                  'home-recommended',
                )}

                {nearbyPlans.length > 0 ? (
                  renderActivitySection('Plans Near You', nearbyPlans, 'home-nearby')
                ) : (
                  <View style={styles.section} testID="home-nearby-empty">
                    <SectionHeader title="Plans Near You" />
                    <EmptyState
                      title="Nothing nearby just yet"
                      message={`No plans are showing within ${activeRadius} km of ${neighborhoodName}. Widen your search or start one.`}
                      illustration="empty_search"
                      primaryActionLabel="Expand to 15 km"
                      onPrimaryAction={() => openExplore({ radiusKm: '15' })}
                      secondaryActionLabel="Create a plan"
                      onSecondaryAction={() => router.push('/activities/create/step-1' as Href)}
                      testID="home-radius-empty-state"
                    />
                  </View>
                )}

                {renderActivitySection(
                  'Trending in Pune',
                  homeQuery.data.trendingPlans,
                  'home-trending',
                )}

                {homeQuery.data.seedCommunities.length > 0 ? (
                  <View style={styles.section} testID="home-communities">
                    <SectionHeader
                      title="Explore Communities"
                      actionLabel="See all"
                      onActionPress={() => router.push('/communities' as Href)}
                    />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.horizontalCards}
                    >
                      {homeQuery.data.seedCommunities.map((community) => (
                        <CommunityCard
                          key={community.id}
                          community={community}
                          onPress={() => router.push(`/communities/${community.id}` as Href)}
                          onJoinPress={() =>
                            communityMembershipMutation.mutate({
                              community,
                              targetJoined: !community.isJoined,
                            })
                          }
                          isJoining={
                            communityMembershipMutation.isPending &&
                            communityMembershipMutation.variables?.community.id === community.id
                          }
                          testID={`home-community-${community.id}`}
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <NeighborhoodPickerSheet
        visible={neighborhoodSheetVisible}
        neighborhoodId={activeNeighborhoodId}
        radiusKm={activeRadius}
        onClose={() => setNeighborhoodSheetVisible(false)}
        onApplied={(neighborhoodId, radiusKm) => {
          setSelectedNeighborhoodId(neighborhoodId);
          setSelectedRadius(radiusKm);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 104,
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
    paddingHorizontal: 8,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationPill: {
    flexShrink: 1,
    maxWidth: 146,
    minWidth: 0,
    height: 36,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  locationLabel: {
    flexShrink: 1,
    minWidth: 0,
  },
  heroRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  notificationButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderWidth: 2,
    borderRadius: 5,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  greeting: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroAvatarItem: {
    zIndex: 1,
  },
  heroAvatarOverlap: {
    marginLeft: -10,
  },
  sheet: {
    marginTop: -24,
    minHeight: 450,
    paddingTop: 28,
    paddingBottom: 24,
    overflow: 'hidden',
  },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 20,
  },
  searchSection: {
    gap: 10,
  },
  categoryScroll: {
    marginHorizontal: -16,
  },
  categoryGrid: {
    paddingHorizontal: 16,
    gap: 10,
  },
  categoryItem: {
    width: 66,
    alignItems: 'center',
    gap: 6,
  },
  categoryIcon: {
    width: 54,
    height: 54,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: 8,
  },
  quickPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  quickPillLabel: {
    flexShrink: 1,
  },
  section: {
    gap: 12,
  },
  verticalCards: {
    gap: 12,
  },
  horizontalCards: {
    gap: 12,
    paddingVertical: 2,
    paddingRight: 16,
  },
  horizontalActivityCard: {
    maxWidth: '100%',
  },
  retryBanner: {
    minHeight: 52,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryText: {
    flex: 1,
    minWidth: 0,
  },
  loadingSection: {
    gap: 12,
  },
  pressed: {
    opacity: 0.8,
  },
});

export default function HomeTabScreenTransition(): React.JSX.Element {
  return (
    <TabScreenTransition>
      <HomeTabScreen />
    </TabScreenTransition>
  );
}
