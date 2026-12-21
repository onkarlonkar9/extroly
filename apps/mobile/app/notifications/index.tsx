import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NotificationItem } from '../../src/features/notifications/api/notificationsApi';
import { NotificationRow } from '../../src/features/notifications/components/NotificationRow';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '../../src/features/notifications/hooks/useNotifications';
import type { NotificationFilter } from '../../src/features/notifications/api/notificationsApi';
import { sanitizeDeepLinkPath } from '../../src/features/auth/routing';
import { AppIcon, type AppIconName } from '../../src/shared/components/AppIcon';
import { Button } from '../../src/shared/components/Button';
import { EmptyState } from '../../src/shared/components/EmptyState';
import { IconButton } from '../../src/shared/components/IconButton';
import { SkeletonLoader } from '../../src/shared/components/SkeletonLoader';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const FILTERS: Array<{ key: NotificationFilter; label: string; iconName: AppIconName }> = [
  { key: 'all', label: 'All', iconName: 'apps' },
  { key: 'activities', label: 'Activities', iconName: 'event' },
  { key: 'requests', label: 'Requests', iconName: 'person_add' },
  { key: 'communities', label: 'Communities', iconName: 'groups' },
];

function istDateKey(value: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function todayIstKey(): string {
  return istDateKey(new Date().toISOString());
}

export default function NotificationsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded } = useTheme();
  const [category, setCategory] = useState<NotificationFilter>('all');
  const query = useNotificationsQuery(category);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();
  const showToast = useToastStore((state) => state.showToast);
  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data?.pages],
  );
  const todayKey = todayIstKey();
  const todayItems = items.filter((item) => istDateKey(item.createdAt) === todayKey);
  const earlierItems = items.filter((item) => istDateKey(item.createdAt) !== todayKey);
  const unreadCount = query.data?.pages[0]?.unreadCount ?? 0;

  const openNotification = async (notification: NotificationItem): Promise<void> => {
    const safePath = sanitizeDeepLinkPath(notification.deepLinkPath);
    if (!safePath) {
      showToast({ message: 'This notification is no longer available.' });
      return;
    }
    if (!notification.readAt) {
      try {
        await markReadMutation.mutateAsync(notification.id);
      } catch {
        // Opening a notification still works if the read receipt could not be saved.
      }
    }
    router.push(safePath as Href);
  };

  const renderRows = (rows: NotificationItem[]) =>
    rows.map((item) => (
      <NotificationRow
        key={item.id}
        notification={item}
        onPress={() => void openNotification(item)}
      />
    ));

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}>
      <View
        style={[styles.header, { paddingTop: insets.top + 4, borderColor: colors.outlineVariant }]}
      >
        <IconButton
          iconName="arrow_back"
          accessibilityLabel="Back"
          surface="neutral"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
        />
        <Text
          accessibilityRole="header"
          style={[
            getTextStyle('headline-sm', fontsLoaded),
            styles.headerTitle,
            { color: colors.onSurface },
          ]}
        >
          Notifications
        </Text>
        <IconButton
          iconName="settings"
          accessibilityLabel="Open settings"
          surface="neutral"
          onPress={() => router.push('/settings' as Href)}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        accessibilityRole="tablist"
      >
        {FILTERS.map((filter) => {
          const selected = category === filter.key;
          return (
            <Pressable
              key={filter.key}
              accessible
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hitSlop={{ top: 4, bottom: 4 }}
              onPress={() => setCategory(filter.key)}
              style={({ pressed }) => [
                styles.filter,
                {
                  backgroundColor: selected ? colors.primaryContainer : colors.surfaceContainerLow,
                  borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <AppIcon
                name={filter.iconName}
                size={15}
                color={selected ? colors.onPrimaryContainer : colors.onSurfaceVariant}
              />
              <Text
                style={[
                  getTextStyle('label-md', fontsLoaded),
                  { color: selected ? colors.onPrimaryContainer : colors.onSurfaceVariant },
                ]}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {items.length > 0 && !query.isPending && (
        <View style={styles.utilityRow}>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
          </Text>
          {unreadCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications read"
              disabled={markAllMutation.isPending}
              onPress={() =>
                markAllMutation.mutate(category, {
                  onError: () => showToast({ message: "We couldn't mark these as read. Try again." }),
                })
              }
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed || markAllMutation.isPending ? 0.65 : 1 })}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Mark all read
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.feed, { paddingBottom: insets.bottom + 28 }]}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => void query.refetch()}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {query.isPending ? (
          <SkeletonLoader variant="card" count={5} accessibilityLabel="Loading notifications" />
        ) : query.isError && items.length === 0 ? (
          <EmptyState
            title="Couldn’t load notifications"
            message="Check your connection and try again."
            iconName="wifi_off"
            primaryActionLabel="Try again"
            onPrimaryAction={() => void query.refetch()}
            carded={false}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="You’re all caught up!"
            message="When a plan or connection needs your attention, you’ll find it here."
            iconName="notifications"
            primaryActionLabel="Browse Pune plans"
            onPrimaryAction={() => router.replace('/(tabs)/explore' as Href)}
            carded={false}
          />
        ) : (
          <>
            {todayItems.length > 0 ? (
              <View style={styles.group}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Today
                </Text>
                {renderRows(todayItems)}
              </View>
            ) : null}
            {earlierItems.length > 0 ? (
              <View style={styles.group}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Earlier
                </Text>
                {renderRows(earlierItems)}
              </View>
            ) : null}
            {query.hasNextPage ? (
              <Button
                label="Load older notifications"
                variant="secondary"
                loading={query.isFetchingNextPage}
                disabled={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
                fullWidth
              />
            ) : null}
          </>
        )}
        {query.isError && items.length > 0 ? (
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.inlineError,
              { color: colors.error },
            ]}
          >
            Couldn’t refresh. Pull down to try again.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { flex: 1 },
  filters: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  filter: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  utilityRow: {
    minHeight: 42,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  feed: { paddingHorizontal: 16, paddingTop: 8, gap: 18, flexGrow: 1 },
  group: { gap: 10 },
  inlineError: { textAlign: 'center', paddingVertical: 8 },
});
