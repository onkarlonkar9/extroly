import React, { useState } from 'react';
import { router, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Avatar,
  Button,
  ActivityCard,
  ExtrolyBrandMark,
  IconButton,
  OfflineStatusBanner,
  SegmentedTabPills,
  StateWrapper,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { AppIcon, type AppIconName } from '../../src/shared/components/AppIcon';
import { useKeyboardAndSafeArea } from '../../src/shared/hooks/useKeyboardAndSafeArea';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { CompletionProgressCard } from '../../src/features/profile/components/CompletionProgressCard';
import {
  ProfileStatsGrid,
  type ProfileStatKey,
} from '../../src/features/profile/components/ProfileStatsGrid';
import { useOwnProfileQuery } from '../../src/features/profile/hooks/useProfileQueries';
import { useProfilePhotoUpload } from '../../src/features/profile/hooks/useProfilePhotoUpload';
import { useMyActivitiesQuery } from '../../src/features/activities/hooks/useActivityDetail';
import { GoLiveButton, GoLiveModal, ActiveAvailabilityBanner, useMySpontaneous } from '../../src/features/spontaneous';

type ActivityTab = 'upcoming' | 'created' | 'past';

const ACTIVITY_TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'created', label: 'Created' },
  { key: 'past', label: 'Past' },
] as const;

const STAT_ROUTES: Record<ProfileStatKey, Href> = {
  activities: '/profile/my-activities' as Href,
  communities: { pathname: '/communities', params: { mine: 'true' } },
  connections: '/connections' as Href,
};

function QuickLink({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: AppIconName;
  label: string;
  onPress: () => void;
  testID: string;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickLink,
        {
          backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      testID={testID}
    >
      <View
        style={[
          styles.quickIcon,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.lg },
        ]}
      >
        <AppIcon name={icon} size={20} color={colors.primary} />
      </View>
      <Text
        style={[
          getTextStyle('label-md', fontsLoaded),
          styles.quickLabel,
          { color: colors.onSurface },
        ]}
      >
        {label}
      </Text>
      <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

export default function ProfileTabScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const { tabScrollPaddingBottom } = useKeyboardAndSafeArea();
  const profileQuery = useOwnProfileQuery();
  const isOffline = useNetworkStore(selectIsOffline);
  const {
    pickAndUploadPhoto,
    isUploading: photoUploading,
    photoUri: uploadedPhotoUri,
    error: photoError,
  } = useProfilePhotoUpload();
  const [activityTab, setActivityTab] = useState<ActivityTab>('upcoming');
  const activitiesQuery = useMyActivitiesQuery(activityTab);
  const [goLiveModalVisible, setGoLiveModalVisible] = useState(false);
  const mySpontaneous = useMySpontaneous();

  if (!profileQuery.data && profileQuery.isLoading) {
    return (
      <View
        style={[styles.loading, { backgroundColor: colors.background }]}
        testID="screen-SCR-PRO-01"
      >
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading profile" />
      </View>
    );
  }

  if (!profileQuery.data) {
    return (
      <View
        style={[styles.errorPage, { backgroundColor: colors.background }]}
        testID="screen-SCR-PRO-01"
      >
        <TopAppHeader
          variant="stickyBar"
          title="Profile"
          rightSlot={
            <IconButton
              iconName="tune"
              accessibilityLabel="Settings"
              surface="neutral"
              onPress={() => router.push('/settings')}
              testID="profile-settings"
            />
          }
        />
        <View style={styles.errorBody}>
          <StateWrapper
            isLoading={false}
            isError
            errorTitle="Your profile didn’t load"
            errorMessage="Check your connection and try again."
            onRetry={() => void profileQuery.refetch()}
          >
            <View />
          </StateWrapper>
        </View>
      </View>
    );
  }

  const profile = profileQuery.data;
  const neighborhood = profile.neighborhood?.name;
  const activityEmptyCopy: Record<ActivityTab, string> = {
    upcoming: 'No upcoming plans yet',
    created: 'You haven’t hosted a plan yet',
    past: 'Completed plans will appear here',
  };
  const previewActivities = activitiesQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-PRO-01">
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(96, tabScrollPaddingBottom) }}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <TopAppHeader
            variant="illustratedHero"
            illustration="hero_profile_sky"
            heroHeight={160}
            topLeftSlot={
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="EXTROLY home"
                onPress={() => router.navigate('/(tabs)')}
                hitSlop={6}
                style={[
                  styles.brandPill,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
                ]}
              >
                <ExtrolyBrandMark size={20} />
                <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
                  EXTROLY
                </Text>
              </Pressable>
            }
            topRightSlot={
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="Settings"
                onPress={() => router.push('/settings')}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.settingsButton,
                  {
                    backgroundColor: pressed
                      ? colors.surfaceVariant
                      : colors.surfaceContainerLowest,
                    borderRadius: radii.full,
                  },
                ]}
                testID="profile-settings"
              >
                <AppIcon name="settings" size={18} color={colors.onSurface} />
              </Pressable>
            }
          />

          <View
            style={[
              styles.sheet,
              {
                marginTop: -24,
                backgroundColor: colors.surfaceContainerLowest,
                borderTopLeftRadius: radii['2xl'],
                borderTopRightRadius: radii['2xl'],
              },
            ]}
          >
            <OfflineStatusBanner
              visible={isOffline}
              message="You’re offline — showing your saved profile"
              style={styles.offlineBanner}
            />

            <View style={styles.identity}>
              <Avatar
                name={profile.displayName}
                uri={uploadedPhotoUri ?? profile.avatarUrl}
                size={80}
                editable={!isOffline && !photoUploading}
                onEditPress={() => void pickAndUploadPhoto()}
                accessibilityLabel="Your profile photo"
                testID="profile-avatar"
              />
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
              >
                {profile.displayName}
              </Text>
              <View style={styles.locationLine}>
                <AppIcon name="location_on" size={15} color={colors.primary} />
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Pune{neighborhood ? ` · ${neighborhood}` : ''}
                </Text>
              </View>
              {photoUploading ? (
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Saving photo…
                </Text>
              ) : null}
              {photoError ? (
                <Text
                  accessibilityRole="alert"
                  style={[
                    getTextStyle('body-sm', fontsLoaded),
                    { color: colors.error, textAlign: 'center' },
                  ]}
                >
                  {photoError}
                </Text>
              ) : null}
            </View>

            <ProfileStatsGrid
              activities={profile.stats.lifetimeJoinsCount}
              communities={profile.stats.communitiesCount}
              connections={profile.stats.connectionsCount}
              onPress={(key) => router.push(STAT_ROUTES[key])}
            />

            <Button
              label="Edit profile"
              variant="secondary"
              iconName="edit"
              fullWidth
              onPress={() => router.push('/profile/edit' as Href)}
              testID="profile-edit-button"
            />

            {/* Spontaneous Availability Section */}
            {mySpontaneous.data ? (
              <ActiveAvailabilityBanner availability={mySpontaneous.data} />
            ) : (
              <GoLiveButton onPress={() => setGoLiveModalVisible(true)} variant="card" />
            )}

            {profile.profileCompletionPct < 100 ? (
              <CompletionProgressCard
                percentage={profile.profileCompletionPct}
                onPress={() => router.push('/profile/edit?section=preferences' as Href)}
              />
            ) : null}

            <View style={styles.quickLinks}>
              <QuickLink
                icon="bookmark"
                label="Saved Plans"
                onPress={() => router.push('/saved' as Href)}
                testID="profile-saved-plans"
              />
              <QuickLink
                icon="bookmarks"
                label="Collections"
                onPress={() => router.push('/collections' as Href)}
                testID="profile-collections"
              />
              <QuickLink
                icon="confirmation_number"
                label="My Bookings"
                onPress={() => router.push('/bookings' as Href)}
                testID="profile-bookings"
              />
              <QuickLink
                icon="qr_code_2"
                label="Invite Friends"
                onPress={() => router.push('/invites' as Href)}
                testID="profile-invites"
              />
              <QuickLink
                icon="trending_up"
                label="Host Hub"
                onPress={() => router.push('/host/dashboard' as Href)}
                testID="profile-host-hub"
              />
              <QuickLink
                icon="verified_user"
                label="Verification"
                onPress={() => router.push('/verification' as Href)}
                testID="profile-verification"
              />
              <QuickLink
                icon="shield"
                label="Safety Centre"
                onPress={() => router.push('/safety')}
                testID="profile-safety-centre"
              />
              <QuickLink
                icon="reviews"
                label="My Reviews"
                onPress={() => router.push('/profile/reviews' as Href)}
                testID="profile-reviews"
              />
            </View>

            <View style={styles.activitiesHeader}>
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}
              >
                My activities
              </Text>
              <Pressable
                accessible
                accessibilityRole="button"
                accessibilityLabel="See all my activities"
                onPress={() => router.push('/profile/my-activities' as Href)}
                hitSlop={4}
                style={styles.seeAll}
              >
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                  See all
                </Text>
                <AppIcon name="arrow_forward" size={15} color={colors.primary} />
              </Pressable>
            </View>

            <SegmentedTabPills
              items={ACTIVITY_TABS}
              selectedKey={activityTab}
              onSelect={setActivityTab}
              testID="profile-activity-tabs"
            />

            {activitiesQuery.isPending && previewActivities.length === 0 ? (
              <SkeletonLoader
                variant="card"
                count={2}
                accessibilityLabel="Loading your activities"
              />
            ) : activitiesQuery.isError && previewActivities.length === 0 ? (
              <StateWrapper
                isLoading={false}
                isError
                errorTitle="Your activities didn’t load"
                errorMessage="Check your connection and try again."
                onRetry={() => void activitiesQuery.refetch()}
              >
                <View />
              </StateWrapper>
            ) : previewActivities.length > 0 ? (
              <View style={styles.activityList}>
                {previewActivities.slice(0, 2).map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    variant={
                      activityTab === 'created' ? 'OrganizerDashboardCard' : 'SavedBookmarkCard'
                    }
                    pendingRequestCount={activity.pendingRequestCount ?? 0}
                    onPress={() =>
                      router.push({ pathname: '/activities/[id]', params: { id: activity.id } })
                    }
                    onReviewRequests={
                      activityTab === 'created'
                        ? () =>
                            router.push({
                              pathname: '/activities/[id]/participants',
                              params: { id: activity.id },
                            })
                        : undefined
                    }
                  />
                ))}
                {activitiesQuery.isError ? (
                  <View
                    style={[
                      styles.refreshNotice,
                      { borderRadius: radii.lg, backgroundColor: colors.errorContainer },
                    ]}
                  >
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onErrorContainer, flex: 1 },
                      ]}
                    >
                      Couldn’t refresh this list. Showing saved details.
                    </Text>
                    <Button
                      label="Retry"
                      variant="tertiary"
                      compact
                      onPress={() => void activitiesQuery.refetch()}
                    />
                  </View>
                ) : null}
              </View>
            ) : (
              <View
                style={[
                  styles.activityEmpty,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.xl,
                  },
                ]}
              >
                <AppIcon name="event" size={30} color={colors.primary} />
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {activityEmptyCopy[activityTab]}
                </Text>
                {activityTab === 'upcoming' ? (
                  <Button
                    label="Explore Pune plans"
                    variant="tertiary"
                    compact
                    onPress={() => router.navigate('/(tabs)/explore')}
                  />
                ) : activityTab === 'created' ? (
                  <Button
                    label="Host a plan"
                    variant="tertiary"
                    compact
                    onPress={() => router.push('/activities/create/step-1')}
                  />
                ) : null}
                {activitiesQuery.isError ? (
                  <Button
                    label="Retry"
                    variant="secondary"
                    compact
                    onPress={() => void activitiesQuery.refetch()}
                  />
                ) : null}
              </View>
            )}

            {profileQuery.isError ? (
              <View
                style={[
                  styles.refreshNotice,
                  { borderRadius: radii.lg, backgroundColor: colors.errorContainer },
                ]}
              >
                <Text
                  style={[
                    getTextStyle('body-sm', fontsLoaded),
                    { color: colors.onErrorContainer, flex: 1 },
                  ]}
                >
                  Couldn’t refresh your profile. Showing the last saved version.
                </Text>
                <Button
                  label="Retry"
                  variant="tertiary"
                  compact
                  onPress={() => void profileQuery.refetch()}
                />
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      
      {/* Go Live Modal */}
      <GoLiveModal visible={goLiveModalVisible} onClose={() => setGoLiveModalVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorPage: { flex: 1 },
  errorBody: { flex: 1, justifyContent: 'center', padding: 16 },
  brandPill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  settingsButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  sheet: { paddingHorizontal: 16, paddingTop: 12, gap: 20 },
  offlineBanner: { marginHorizontal: -16 },
  identity: { alignItems: 'center', gap: 6, marginTop: -52 },
  locationLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  quickLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickLink: {
    width: '48%',
    minHeight: 62,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
  },
  quickIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { flex: 1, flexShrink: 1 },
  activitiesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  seeAll: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 4 },
  activityList: { gap: 12 },
  activityEmpty: {
    minHeight: 150,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
  refreshNotice: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
