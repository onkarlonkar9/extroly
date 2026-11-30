import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import {
  ActivityCard,
  Button,
  EmptyState,
  OfflineStatusBanner,
  SkeletonLoader,
  StateWrapper,
  TopAppHeader,
} from '../../src/shared/components';
import { useSavedActivitiesQuery } from '../../src/features/discovery/hooks/useSavedActivities';
import { useToggleSaveMutation } from '../../src/features/discovery/hooks/useToggleSaveMutation';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function SavedPlansScreen(): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const query = useSavedActivitiesQuery();
  const saveMutation = useToggleSaveMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-SAV-01">
      <TopAppHeader
        variant="stickyBar"
        title="Saved Plans"
        onBackPress={() =>
          router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href)
        }
        rightSlot={
          <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {items.length}
          </Text>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => void query.refetch()}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <OfflineStatusBanner
          visible={isOffline}
          message="Offline — showing saved plans on this device"
        />

        {query.isPending && items.length === 0 ? (
          <SkeletonLoader variant="card" count={4} accessibilityLabel="Loading saved plans" />
        ) : query.isError && items.length === 0 ? (
          <StateWrapper
            isLoading={false}
            isError
            errorTitle="Saved plans didn’t load"
            errorMessage="Check your connection and try again."
            onRetry={() => void query.refetch()}
          >
            <View />
          </StateWrapper>
        ) : items.length === 0 ? (
          <EmptyState
            title="No saved plans yet"
            message="Tap the bookmark on any plan to save it for later."
            iconName="bookmark"
            primaryActionLabel="Explore Pune plans"
            onPrimaryAction={() => router.navigate('/(tabs)/explore')}
            testID="saved-empty-state"
          />
        ) : (
          <StateWrapper
            isLoading={false}
            isError={query.isError}
            hasData
            errorMessage="Couldn’t refresh saved plans. Showing the last saved list."
            onRetry={() => void query.refetch()}
          >
            <View style={styles.list}>
              {items.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  variant="SavedBookmarkCard"
                  onPress={() =>
                    router.push({ pathname: '/activities/[id]', params: { id: activity.id } })
                  }
                  onToggleSave={() => saveMutation.toggle(activity)}
                  isSaving={saveMutation.isSaving(activity.id)}
                  testID={`saved-plan-${activity.id}`}
                />
              ))}
              {query.hasNextPage ? (
                <Button
                  label={query.isFetchingNextPage ? 'Loading more plans…' : 'Load more saved plans'}
                  variant="secondary"
                  onPress={() => void query.fetchNextPage()}
                  disabled={query.isFetchingNextPage || isOffline}
                />
              ) : null}
            </View>
          </StateWrapper>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, gap: 16, padding: 16, paddingBottom: 32 },
  list: { gap: 12 },
});
