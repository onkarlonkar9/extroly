import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ActivityCard,
  Button,
  EmptyState,
  OfflineStatusBanner,
  SegmentedTabPills,
  TopAppHeader,
} from '../../src/shared/components';
import { useMyActivitiesQuery } from '../../src/features/activities/hooks/useActivityDetail';
import type { MyActivitiesTab } from '../../src/features/activities/api/activitiesApi';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const ACTIVITY_TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'created', label: 'Created' },
  { key: 'past', label: 'Past' },
] as const;

const EMPTY_COPY: Record<MyActivitiesTab, { title: string; message: string; action?: string }> = {
  upcoming: {
    title: 'No upcoming plans yet',
    message: 'Join a local plan to find it here.',
    action: 'Explore Pune plans',
  },
  created: {
    title: 'You haven’t hosted a plan yet',
    message: 'Bring your community together with a simple local plan.',
    action: 'Host a plan',
  },
  past: {
    title: 'No past plans yet',
    message: 'Completed and cancelled plans will appear here.',
  },
};

export default function MyActivitiesScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  const offline = useNetworkStore(selectIsOffline);
  const [tab, setTab] = useState<MyActivitiesTab>('upcoming');
  const query = useMyActivitiesQuery(tab);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const empty = EMPTY_COPY[tab];

  const renderHeader = (): React.JSX.Element => (
    <View style={styles.headerContent}>
      <TopAppHeader variant="stickyBar" title="My activities" onBackPress={() => router.back()} />
      <OfflineStatusBanner visible={offline} message="You’re offline — showing cached activities" />
      <SegmentedTabPills
        items={ACTIVITY_TABS}
        selectedKey={tab}
        onSelect={setTab}
        testID="my-activities-tabs"
      />
      {query.isError && items.length > 0 ? (
        <View style={[styles.inlineError, { backgroundColor: colors.errorContainer }]}>
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              { color: colors.onErrorContainer, flex: 1 },
            ]}
          >
            Couldn’t refresh. Showing your saved activities.
          </Text>
          <Button label="Retry" variant="tertiary" compact onPress={() => void query.refetch()} />
        </View>
      ) : null}
    </View>
  );

  const renderEmpty = (): React.JSX.Element => {
    if (query.isPending) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading activities" />
        </View>
      );
    }
    if (query.isError) {
      return (
        <EmptyState
          title="Activities didn’t load"
          message="Check your connection and try again."
          iconName="wifi_off"
          primaryActionLabel="Retry"
          onPrimaryAction={() => void query.refetch()}
          carded={false}
        />
      );
    }
    return (
      <EmptyState
        title={empty.title}
        message={empty.message}
        iconName={tab === 'past' ? 'event' : tab === 'created' ? 'add' : 'explore'}
        primaryActionLabel={empty.action}
        onPrimaryAction={
          tab === 'upcoming'
            ? () => router.navigate('/(tabs)/explore')
            : tab === 'created'
              ? () => router.push('/activities/create/step-1')
              : undefined
        }
        carded={false}
      />
    );
  };

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      testID="screen-SCR-PRO-02"
    >
      <FlatList
        data={items}
        keyExtractor={(activity) => activity.id}
        renderItem={({ item }) => (
          <View style={styles.activityItem}>
            <ActivityCard
              activity={item}
              variant={tab === 'created' ? 'OrganizerDashboardCard' : 'SavedBookmarkCard'}
              pendingRequestCount={item.pendingRequestCount ?? 0}
              onPress={() => router.push({ pathname: '/activities/[id]', params: { id: item.id } })}
              onReviewRequests={
                tab === 'created'
                  ? () =>
                      router.push({
                        pathname: '/activities/[id]/participants',
                        params: { id: item.id },
                      })
                  : undefined
              }
            />
            {tab === 'past' && item.status === 'COMPLETED' && item.viewerStatus === 'JOINED' ? (
              <Button
                label="Give private feedback"
                variant="tertiary"
                compact
                onPress={() =>
                  router.push({ pathname: '/activities/[id]/recap', params: { id: item.id } })
                }
              />
            ) : null}
          </View>
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListFooterComponent={
          query.hasNextPage ? (
            <Button
              label={query.isFetchingNextPage ? 'Loading…' : 'Load more'}
              variant="secondary"
              compact
              loading={query.isFetchingNextPage}
              disabled={offline || query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
              style={styles.loadMore}
            />
          ) : undefined
        }
        contentContainerStyle={styles.listContent}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage && !offline) {
            void query.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        onRefresh={() => void query.refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingBottom: 28, flexGrow: 1 },
  headerContent: { gap: 14, paddingBottom: 18 },
  activityItem: { gap: 6 },
  separator: { height: 12 },
  loadingState: { minHeight: 190, alignItems: 'center', justifyContent: 'center' },
  inlineError: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadMore: { alignSelf: 'center', marginTop: 12 },
});
