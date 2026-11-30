import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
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
  ActivityCard,
  AppIcon,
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
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

const CATEGORY_PRESETS = [
  { slug: 'wellness', label: 'Wellness', icon: 'self_improvement' as const },
  { slug: 'cafes', label: 'Cafes', icon: 'local_cafe' as const },
  { slug: 'sports', label: 'Sports', icon: 'sports_tennis' as const },
  { slug: 'outdoors', label: 'Outdoors', icon: 'forest' as const },
] as const;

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
  slug: (typeof CATEGORY_PRESETS)[number]['slug'],
): ActivityCategorySummary | undefined {
  return categories.find((category) => category.slug === slug);
}

export default function HomeTabScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const communityMembershipMutation = useToggleCommunityMembershipMutation();
  const savedMutation = useToggleSaveMutation();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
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
      CATEGORY_PRESETS.map((preset) => ({
        ...preset,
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
          style={horizontal ? styles.horizontalActivityCard : undefined}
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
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
        contentContainerStyle={styles.scrollContent}
      >
        <TopAppHeader
          variant="illustratedHero"
          illustration="hero_home_pune"
          heroHeight={256}
          testID="home-hero"
          topLeftSlot={
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Choose neighborhood. Pune, ${neighborhoodName}`}
              onPress={() => setNeighborhoodSheetVisible(true)}
              style={({ pressed }) => [
                styles.locationPill,
                { backgroundColor: colors.surfaceContainerLowest },
                pressed && styles.pressed,
              ]}
              testID="home-neighborhood-open"
            >
              <ExtrolyBrandMark size={28} accessibilityLabel="Extroly" />
              <View style={styles.locationCopy}>
                <Text
                  numberOfLines={1}
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Pune
                </Text>
                <Text
                  numberOfLines={1}
                  style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
                >
                  {neighborhoodName}
                </Text>
              </View>
              <AppIcon name="expand_more" size={18} color={colors.onSurfaceVariant} />
            </Pressable>
          }
          topRightSlot={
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
          }
          bottomContent={
            <View style={styles.greeting}>
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}
              >
                {profileFirstName ? `${getGreeting()}, ${profileFirstName}` : getGreeting()}
              </Text>
              <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onPrimary }]}>
                Make room for a good plan.
              </Text>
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

            <View style={styles.categoryGrid} testID="home-category-grid">
              {sortedCategories.map((item) => (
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
                      { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.full },
                    ]}
                  >
                    <AppIcon name={item.icon} size={24} color={colors.primary} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurface }]}
                  >
                    {item.category?.name ?? item.label}
                  </Text>
                </Pressable>
              ))}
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
  locationPill: {
    maxWidth: 235,
    minHeight: 52,
    borderRadius: 28,
    paddingHorizontal: 9,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationCopy: {
    minWidth: 0,
    flex: 1,
    gap: 0,
  },
  notificationButton: {
    width: 44,
    height: 44,
  },
  notificationDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 10,
    height: 10,
    borderWidth: 2,
    borderRadius: 5,
  },
  greeting: {
    gap: 4,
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
    paddingHorizontal: 20,
    gap: 28,
  },
  searchSection: {
    gap: 12,
  },
  categoryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 8,
  },
  categoryIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingRight: 20,
  },
  horizontalActivityCard: {
    width: 310,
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
