import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../shared/components/Avatar';
import { AppIcon } from '../../../shared/components/AppIcon';
import { getTextStyle, TABULAR_NUMS_STYLE, useTheme } from '../../../shared/theme';
import type { ConversationSummary } from '../api/messagingApi';

export function formatThreadTimestamp(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const localDate = (candidate: Date) =>
    candidate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  if (localDate(date) === localDate(today)) {
    return date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  }
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (localDate(date) === localDate(yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function latestSnippet(conversation: ConversationSummary): string {
  const message = conversation.lastMessage;
  if (!message) return 'Start the conversation';
  if (message.isHiddenBlockedUser) return 'Message unavailable';
  const body = message.body?.trim();
  if (!body) return message.kind === 'SYSTEM' ? 'Plan updated' : 'New message';
  return (conversation.type === 'ACTIVITY_GROUP' || conversation.type === 'COMMUNITY') &&
    message.sender?.displayName
    ? `${message.sender.displayName}: ${body}`
    : body;
}

export interface ThreadRowProps {
  conversation: ConversationSummary;
  onPress: () => void;
  testID?: string;
}

export function ThreadRow({ conversation, onPress, testID }: ThreadRowProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const isCommunity = conversation.type === 'COMMUNITY';
  const isGroup = conversation.type === 'ACTIVITY_GROUP' || isCommunity;
  const title = isCommunity
    ? (conversation.communityMeta?.name ?? 'Community chat')
    : conversation.type === 'ACTIVITY_GROUP'
      ? (conversation.activityMeta?.title ?? 'Plan group')
      : (conversation.peerUser?.displayName ?? 'Connection');
  const snippet = latestSnippet(conversation);
  const timestamp = formatThreadTimestamp(conversation.lastMessage?.createdAt);
  const unread = conversation.unreadCount > 0;
  const accessibilityLabel = [
    title,
    snippet,
    timestamp,
    unread ? `Unread: ${conversation.unreadCount} messages` : 'Read',
    conversation.isMuted ? 'Muted' : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens this conversation"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: 20,
        },
      ]}
      testID={testID ?? `thread-${conversation.conversationId}`}
    >
      {isGroup ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Plan group"
          style={[
            styles.groupAvatar,
            { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
          ]}
        >
          <AppIcon name="groups" size={24} color={colors.onPrimary} />
        </View>
      ) : (
        <Avatar
          name={title}
          uri={conversation.peerUser?.avatarUrl}
          size={48}
          accessibilityLabel={`${title}'s avatar`}
        />
      )}

      <View style={styles.copy}>
        <View style={styles.titleLine}>
          <Text
            numberOfLines={1}
            style={[
              getTextStyle('title-sm', fontsLoaded),
              styles.title,
              { color: colors.onSurface, fontWeight: unread ? '700' : undefined },
            ]}
          >
            {title}
          </Text>
          {conversation.isMuted ? (
            <View
              accessible
              accessibilityLabel="Muted"
              style={[styles.mutedBadge, { backgroundColor: colors.surfaceContainerLowest }]}
            >
              <AppIcon name="notifications_off" size={15} color={colors.onSurfaceVariant} />
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
        >
          {snippet}
        </Text>
      </View>

      <View style={styles.trailing}>
        {timestamp ? (
          <Text
            numberOfLines={1}
            style={[
              getTextStyle('mono-sm', fontsLoaded),
              TABULAR_NUMS_STYLE,
              styles.timestamp,
              { color: unread ? colors.primaryContainer : colors.onSurfaceVariant },
            ]}
          >
            {timestamp}
          </Text>
        ) : null}
        {unread ? (
          <View
            style={[
              styles.unreadPill,
              { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
            ]}
          >
            <Text
              allowFontScaling={false}
              style={[
                getTextStyle('label-sm', fontsLoaded),
                styles.unreadText,
                { color: colors.onPrimary },
              ]}
            >
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 78,
    padding: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  groupAvatar: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { flexShrink: 1 },
  mutedBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailing: { alignItems: 'flex-end', justifyContent: 'center', gap: 7, minWidth: 42 },
  timestamp: { fontSize: 10, lineHeight: 13 },
  unreadPill: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { fontSize: 11, lineHeight: 14 },
});
