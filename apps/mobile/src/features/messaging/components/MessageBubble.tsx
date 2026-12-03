import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../shared/components/Avatar';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { ChatMessage } from '../api/messagingApi';

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export interface MessageBubbleProps {
  message: ChatMessage;
  currentUserId: string;
  isGroup: boolean;
  onRetry?: (message: ChatMessage) => void;
}

export function MessageBubble({
  message,
  currentUserId,
  isGroup,
  onRetry,
}: MessageBubbleProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  if (message.kind === 'SYSTEM') {
    return (
      <View style={styles.systemRow}>
        <Text
          style={[
            getTextStyle('label-sm', fontsLoaded),
            styles.systemPill,
            {
              color: colors.onSurfaceVariant,
              backgroundColor: colors.surfaceContainer,
              borderRadius: radii.full,
            },
          ]}
        >
          {message.body ?? 'Plan updated'}
        </Text>
      </View>
    );
  }

  if (message.isHiddenBlockedUser) {
    return (
      <View
        accessible
        accessibilityLabel="Message from blocked user hidden"
        style={styles.hiddenRow}
      >
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Message from blocked user hidden
        </Text>
      </View>
    );
  }

  const outgoing = message.sender?.userId === currentUserId;
  const displayName = message.sender?.displayName ?? 'Member';
  const failed = message.deliveryState === 'failed';
  const sending = message.deliveryState === 'sending';
  return (
    <View style={[styles.messageRow, outgoing ? styles.outgoingRow : styles.incomingRow]}>
      {!outgoing && isGroup ? (
        <Avatar name={displayName} uri={message.sender?.avatarUrl} size={28} />
      ) : null}
      <View
        style={[styles.messageColumn, outgoing ? styles.outgoingColumn : styles.incomingColumn]}
      >
        {!outgoing && isGroup ? (
          <Text
            style={[
              getTextStyle('label-sm', fontsLoaded),
              styles.senderName,
              { color: colors.primary },
            ]}
          >
            {displayName}
          </Text>
        ) : null}
        <View
          style={[
            styles.bubble,
            outgoing
              ? { backgroundColor: colors.primaryContainer, borderBottomRightRadius: 6 }
              : { backgroundColor: colors.surfaceContainerLow, borderBottomLeftRadius: 6 },
          ]}
        >
          <Text
            style={[
              getTextStyle('body-md', fontsLoaded),
              { color: outgoing ? colors.onPrimary : colors.onSurface },
            ]}
          >
            {message.body ?? ''}
          </Text>
        </View>
        <View style={[styles.metaRow, outgoing ? styles.metaEnd : styles.metaStart]}>
          <Text
            style={[
              getTextStyle('mono-sm', fontsLoaded),
              styles.time,
              { color: colors.onSurfaceVariant },
            ]}
          >
            {formatTime(message.createdAt ?? '')}
          </Text>
          {outgoing && sending ? (
            <Text
              style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Sending…
            </Text>
          ) : outgoing && failed ? (
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel="Failed to send, double tap to retry"
              hitSlop={8}
              onPress={() => onRetry?.(message)}
              style={styles.retryTarget}
              testID="message-retry"
            >
              <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}>
                ! Failed — Tap to retry
              </Text>
            </Pressable>
          ) : outgoing ? (
            <Text
              style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Sent
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  systemRow: { alignItems: 'center', paddingVertical: 8 },
  systemPill: {
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlign: 'center',
  },
  hiddenRow: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  messageRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  incomingRow: { justifyContent: 'flex-start' },
  outgoingRow: { justifyContent: 'flex-end' },
  messageColumn: { maxWidth: '82%', gap: 4 },
  incomingColumn: { alignItems: 'flex-start' },
  outgoingColumn: { alignItems: 'flex-end' },
  senderName: { paddingHorizontal: 4 },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  metaRow: { minHeight: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaStart: { justifyContent: 'flex-start' },
  metaEnd: { justifyContent: 'flex-end' },
  time: { fontSize: 10, lineHeight: 13 },
  retryTarget: { minHeight: 32, justifyContent: 'center' },
});
