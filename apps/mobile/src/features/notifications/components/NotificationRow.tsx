import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { NotificationItem } from '../api/notificationsApi';

function notificationIcon(category: NotificationItem['category']): AppIconName {
  if (category === 'ACTIVITIES') return 'event';
  if (category === 'REQUESTS' || category === 'SOCIAL') return 'person';
  if (category === 'COMMUNITIES') return 'groups';
  return 'chat_bubble';
}

export function relativeNotificationTime(dateValue: string, now = Date.now()): string {
  const elapsed = Math.max(0, now - new Date(dateValue).getTime());
  if (!Number.isFinite(elapsed) || elapsed < 60_000) return 'now';
  if (elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))}h ago`;
  if (elapsed < 7 * 24 * 60 * 60_000) return `${Math.floor(elapsed / (24 * 60 * 60_000))}d ago`;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(dateValue));
}

export function NotificationRow({
  notification,
  onPress,
}: {
  notification: NotificationItem;
  onPress: () => void;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const unread = notification.readAt === null;
  const actor = notification.actorName?.trim();

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread: ' : ''}${actor ? `${actor}. ` : ''}${notification.title}. ${notification.body}. ${relativeNotificationTime(notification.createdAt)}`}
      accessibilityState={{ selected: unread }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: unread ? colors.surfaceContainerLow : colors.surfaceContainerLowest,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
      testID={`notification-${notification.id}`}
    >
      <View style={[styles.iconCircle, { backgroundColor: colors.surfaceContainerLowest }]}>
        <AppIcon name={notificationIcon(notification.category)} size={20} color={colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
          {actor ? <Text style={[getTextStyle('title-sm', fontsLoaded)]}>{actor} · </Text> : null}
          <Text style={[getTextStyle('title-sm', fontsLoaded)]}>{notification.title}</Text>
        </Text>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {notification.body}
        </Text>
        <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {relativeNotificationTime(notification.createdAt)}
        </Text>
      </View>
      <View style={styles.trailing}>
        {unread ? (
          <>
            <View style={[styles.unreadDot, { backgroundColor: colors.primaryContainer }]} />
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
              Unread
            </Text>
          </>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 92,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  trailing: { minWidth: 8, alignItems: 'center', gap: 5, paddingTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
});
