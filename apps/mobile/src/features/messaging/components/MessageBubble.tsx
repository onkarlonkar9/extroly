import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { AppIcon } from '../../../shared/components/AppIcon';
import { Avatar } from '../../../shared/components/Avatar';
import { IconButton } from '../../../shared/components/IconButton';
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
  const [previewOpen, setPreviewOpen] = useState(false);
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

  if (message.kind === 'ANNOUNCEMENT') {
    const announcer = message.sender?.displayName ?? 'Host';
    return (
      <View
        style={[
          styles.announcementCard,
          {
            backgroundColor: colors.secondaryContainer,
            borderColor: colors.secondary,
            borderRadius: radii.xl,
          },
        ]}
        testID={`announcement-message-${message.id}`}
      >
        <View style={styles.announcementHeader}>
          <AppIcon name="campaign" size={18} color={colors.onSecondaryContainer} />
          <Text
            style={[
              getTextStyle('label-md', fontsLoaded),
              { color: colors.onSecondaryContainer, flex: 1 },
            ]}
          >
            Announcement · {announcer}
          </Text>
          <Text
            style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
          >
            {formatTime(message.createdAt ?? '')}
          </Text>
        </View>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
          {message.body ?? ''}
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
          {message.attachmentUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View full size photo"
              onPress={() => setPreviewOpen(true)}
              style={styles.attachmentWrap}
              testID="message-attachment-image"
            >
              <Image
                source={{ uri: message.attachmentUrl }}
                style={[styles.attachmentImage, { borderRadius: radii.md }]}
                contentFit="cover"
                transition={150}
              />
            </Pressable>
          ) : null}
          {message.body && message.body !== 'Shared a photo' ? (
            <Text
              style={[
                getTextStyle('body-md', fontsLoaded),
                { color: outgoing ? colors.onPrimary : colors.onSurface },
              ]}
            >
              {message.body}
            </Text>
          ) : !message.attachmentUrl ? (
            <Text
              style={[
                getTextStyle('body-md', fontsLoaded),
                { color: outgoing ? colors.onPrimary : colors.onSurface },
              ]}
            >
              {message.body ?? ''}
            </Text>
          ) : null}
        </View>
        {message.attachmentUrl ? (
          <Modal
            visible={previewOpen}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setPreviewOpen(false)}
          >
            <View style={[styles.previewBackdrop, { backgroundColor: colors.scrimModal }]}>
              <View style={styles.previewHeader}>
                <View style={styles.previewTitleWrap}>
                  <Text
                    style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onPrimary }]}
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>
                  <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outlineVariant }]}>
                    {formatTime(message.createdAt ?? '')}
                  </Text>
                </View>
                <IconButton
                  iconName="close"
                  accessibilityLabel="Close photo preview"
                  onPress={() => setPreviewOpen(false)}
                  surface="neutral"
                />
              </View>
              <Image
                source={{ uri: message.attachmentUrl }}
                style={styles.previewImage}
                contentFit="contain"
              />
            </View>
          </Modal>
        ) : null}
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
  announcementCard: {
    borderWidth: 1,
    padding: 12,
    gap: 6,
    marginVertical: 2,
  },
  announcementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hiddenRow: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  messageRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  incomingRow: { justifyContent: 'flex-start' },
  outgoingRow: { justifyContent: 'flex-end' },
  messageColumn: { maxWidth: '82%', gap: 4 },
  incomingColumn: { alignItems: 'flex-start' },
  outgoingColumn: { alignItems: 'flex-end' },
  senderName: { paddingHorizontal: 4 },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  attachmentWrap: { overflow: 'hidden' },
  attachmentImage: { width: 210, height: 158 },
  previewBackdrop: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 32,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewTitleWrap: { gap: 2, flex: 1 },
  previewImage: { flex: 1, width: '100%' },
  metaRow: { minHeight: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaStart: { justifyContent: 'flex-start' },
  metaEnd: { justifyContent: 'flex-end' },
  time: { fontSize: 10, lineHeight: 13 },
  retryTarget: { minHeight: 32, justifyContent: 'center' },
});
