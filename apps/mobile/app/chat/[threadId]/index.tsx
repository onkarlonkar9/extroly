import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  OfflineStatusBanner,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../../src/shared/components';
import { BottomSheet } from '../../../src/shared/components/BottomSheet';
import { AppIcon } from '../../../src/shared/components/AppIcon';
import { BlockedGroupNotice } from '../../../src/features/messaging/components/BlockedGroupNotice';
import { MessageBubble } from '../../../src/features/messaging/components/MessageBubble';
import {
  MuteDurationSheet,
  type MuteDuration,
} from '../../../src/features/messaging/components/MuteDurationSheet';
import { PinnedMeetupBanner } from '../../../src/features/messaging/components/PinnedMeetupBanner';
import type {
  ChatMessage,
  ConversationSummary,
} from '../../../src/features/messaging/api/messagingApi';
import {
  chatMessageQueryKeys,
  chatMessagesFromCache,
  useChatMessagesQuery,
  useConversationMembersQuery,
  useConversationSummaryQuery,
  useMuteConversationMutation,
  useSendAnnouncementMutation,
  useSendChatMessageMutation,
} from '../../../src/features/messaging/hooks/useChatMessages';
import { useChatRoomSocket } from '../../../src/features/messaging/hooks/useChatRoomSocket';
import { useConnectionsQuery } from '../../../src/features/connections/hooks/useConnections';
import type { ConnectionDto } from '../../../src/features/connections/api/connectionsApi';
import { useActivityDetailQuery } from '../../../src/features/activities/hooks/useActivityDetail';
import { messagingApi } from '../../../src/features/messaging/api/messagingApi';
import { useAuthStore } from '../../../src/features/auth/store/authStore';
import { useNetworkStore } from '../../../src/shared/store/networkStore';
import { useToastStore } from '../../../src/shared/store/toastStore';
import type { ApiPage } from '../../../src/shared/api/types';
import { createRequestId } from '../../../src/shared/api/client';
import { getTextStyle, useTheme } from '../../../src/shared/theme';
import { useBlockUserMutation } from '../../../src/features/safety/hooks/useSafetyMutations';
import { pickAndUploadImage, type UploadedImageResult } from '../../../src/shared/utils/mediaUpload';

function firstParam(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export default function ChatThreadScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, fontsLoaded, radii } = useTheme();
  const params = useLocalSearchParams<{ threadId?: string | string[] }>();
  const conversationId = firstParam(params.threadId);
  const currentUserId = useAuthStore((state) => state.userMeta?.id ?? '');
  const showToast = useToastStore((state) => state.showToast);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const [draft, setDraft] = useState('');
  const [stagedPhoto, setStagedPhoto] = useState<UploadedImageResult | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const [muteVisible, setMuteVisible] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(false);
  const [announcementBody, setAnnouncementBody] = useState('');
  const typingStopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingStartAt = useRef(0);
  const summaryQuery = useConversationSummaryQuery(conversationId);
  const membersQuery = useConversationMembersQuery(conversationId);
  const messagesQuery = useChatMessagesQuery(conversationId);
  const sendMutation = useSendChatMessageMutation(conversationId);
  const sendAnnouncementMutation = useSendAnnouncementMutation(conversationId);
  const muteMutation = useMuteConversationMutation(conversationId);
  const blockMutation = useBlockUserMutation();
  const [blockTarget, setBlockTarget] = useState<{ userId: string; displayName: string } | null>(
    null,
  );
  const summary = summaryQuery.data;
  const readOnly = Boolean(summary && summary.status !== 'ACTIVE');
  const isGroup = summary?.type === 'ACTIVITY_GROUP' || summary?.type === 'COMMUNITY';
  const isCommunity = summary?.type === 'COMMUNITY';
  const activityId = summary?.activityMeta?.activityId ?? '';
  const communityId = summary?.communityMeta?.communityId ?? '';
  const viewerMemberRole = useMemo(
    () => (membersQuery.data?.items ?? []).find((m) => m.userId === currentUserId)?.role,
    [currentUserId, membersQuery.data?.items],
  );
  const canPostAnnouncement = Boolean(
    isGroup &&
      !readOnly &&
      (viewerMemberRole === 'HOST' ||
        viewerMemberRole === 'MODERATOR' ||
        summary?.activityMeta?.hostUserId === currentUserId),
  );
  const activityQuery = useActivityDetailQuery(
    summary?.type === 'ACTIVITY_GROUP' ? activityId : '',
  );
  const connectionsQuery = useConnectionsQuery('', summary?.type === 'DIRECT');
  const roomSocket = useChatRoomSocket(conversationId, Boolean(summary));
  const peerConnection = useMemo(() => {
    const items = connectionsQuery.data?.pages.flatMap((page) => page.items) ?? [];
    return items.find((item: ConnectionDto) => item.userId === summary?.peerUser?.userId);
  }, [connectionsQuery.data, summary?.peerUser?.userId]);
  const orderedMessages = useMemo(
    () => chatMessagesFromCache(messagesQuery.data),
    [messagesQuery.data],
  );
  const messages = useMemo(() => [...orderedMessages].reverse(), [orderedMessages]);
  const containsHiddenMessages = useMemo(
    () => orderedMessages.some((message) => message.isHiddenBlockedUser),
    [orderedMessages],
  );
  const characterCount = Array.from(draft).length;
  const hasSendableContent = characterCount > 0 || stagedPhoto !== null;
  const sendDisabled = readOnly || offline || uploadingPhoto || !hasSendableContent || characterCount > 1000;
  const newestMessage = messages[0];
  const reportableMessage = messages.find(
    (message) => message.sender?.userId && message.sender.userId !== currentUserId,
  );

  useEffect(
    () => () => {
      if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
      if (roomSocket.socket?.connected && roomSocket.joined) {
        roomSocket.socket.emit('typing:stop', { conversationId });
      }
    },
    [conversationId, roomSocket.joined, roomSocket.socket],
  );

  useEffect(() => {
    if (!summary || !newestMessage || newestMessage.id.startsWith('local:')) return;
    let cancelled = false;
    void messagingApi
      .markRead(conversationId, newestMessage.id)
      .then((result) => {
        if (cancelled) return;
        queryClient.setQueryData<ConversationSummary>(
          chatMessageQueryKeys.conversation(conversationId),
          (current) => (current ? { ...current, unreadCount: 0 } : current),
        );
        queryClient.setQueriesData<InfiniteData<ApiPage<ConversationSummary>, string | null>>(
          { queryKey: ['inbox', 'conversations'] },
          (data) =>
            data
              ? {
                  ...data,
                  pages: data.pages.map((page) => ({
                    ...page,
                    items: page.items.map((item) =>
                      item.conversationId === conversationId
                        ? { ...item, unreadCount: result.unreadCount }
                        : item,
                    ),
                  })),
                }
              : data,
        );
        if (roomSocket.socket?.connected && roomSocket.joined) {
          roomSocket.socket.emit('conversation:read', {
            conversationId,
            lastReadMessageId: newestMessage.id,
          });
        }
      })
      .catch(() => {
        // The next foreground/reconnect pass will retry the read marker.
      });
    return () => {
      cancelled = true;
    };
  }, [
    conversationId,
    newestMessage?.id,
    queryClient,
    roomSocket.joined,
    roomSocket.socket,
    summary?.conversationId,
  ]);

  useEffect(
    () => () => {
      void queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
    [queryClient],
  );

  const runSend = (
    body: string,
    clientMessageId: string,
    attachment?: { assetId: string; previewUrl: string },
  ) => {
    sendMutation.mutate({
      body,
      clientMessageId,
      attachmentAssetId: attachment?.assetId,
      attachmentPreviewUrl: attachment?.previewUrl,
      sendViaSocket: attachment ? null : roomSocket.joined ? roomSocket.sendMessage : null,
    });
  };

  const sendDraft = () => {
    const text = draft.trim() || (stagedPhoto ? 'Shared a photo' : '');
    if (!text || Array.from(text).length > 1000 || sendDisabled) return;
    runSend(
      text,
      createRequestId(),
      stagedPhoto
        ? { assetId: stagedPhoto.assetId, previewUrl: stagedPhoto.localUri || stagedPhoto.publicUrl }
        : undefined,
    );
    setDraft('');
    setStagedPhoto(null);
  };

  const handleAttachPhoto = async () => {
    if (readOnly || offline || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await pickAndUploadImage({
        purpose: 'CHAT_MEDIA',
        maxDimension: 1280,
      });
      if (uploaded) {
        setStagedPhoto(uploaded);
      }
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'Could not attach this photo.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const updateDraft = (value: string) => {
    setDraft(value);
    const socket = roomSocket.socket;
    if (!socket?.connected || !roomSocket.joined) return;
    if (!value.trim()) {
      if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
      socket.emit('typing:stop', { conversationId });
      return;
    }
    if (Date.now() - lastTypingStartAt.current >= 2_200) {
      socket.emit('typing:start', { conversationId });
      lastTypingStartAt.current = Date.now();
    }
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    typingStopTimer.current = setTimeout(() => {
      socket.emit('typing:stop', { conversationId });
      typingStopTimer.current = null;
    }, 2_500);
  };

  const retryMessage = (message: ChatMessage) => {
    if (!message.clientMessageId || !message.body) return;
    runSend(
      message.body,
      message.clientMessageId,
      message.attachmentAssetId && message.attachmentUrl
        ? { assetId: message.attachmentAssetId, previewUrl: message.attachmentUrl }
        : undefined,
    );
  };

  const changeMute = async (duration: MuteDuration) => {
    try {
      await muteMutation.mutateAsync(duration);
      setMuteVisible(false);
      setActionsVisible(false);
      showToast({
        message: duration === 'UNMUTE' ? 'Notifications turned back on.' : 'Conversation muted.',
      });
    } catch {
      showToast({ message: 'We couldn’t update notification settings. Please try again.' });
    }
  };

  const submitAnnouncement = async () => {
    const trimmed = announcementBody.trim();
    if (!trimmed) return;
    try {
      await sendAnnouncementMutation.mutateAsync(trimmed);
      setAnnouncementBody('');
      setAnnouncementVisible(false);
      showToast({ message: 'Announcement posted to group chat.' });
    } catch {
      showToast({ message: 'Could not post announcement right now.' });
    }
  };

  const openDetails = () => {
    setActionsVisible(false);
    router.push({
      pathname: '/chat/[threadId]/details',
      params: { threadId: conversationId },
    } as unknown as Href);
  };

  const openParticipants = () => {
    if (activityId) {
      setActionsVisible(false);
      router.push({ pathname: '/activities/[id]/participants', params: { id: activityId } });
      return;
    }
    openDetails();
  };

  const renderMessage: ListRenderItem<ChatMessage> = ({ item }) => (
    <MessageBubble
      message={item}
      currentUserId={currentUserId}
      isGroup={isGroup}
      onRetry={retryMessage}
    />
  );

  const title = isCommunity
    ? (summary?.communityMeta?.name ?? 'Community chat')
    : isGroup
      ? (summary?.activityMeta?.title ?? 'Plan chat')
      : (summary?.peerUser?.displayName ?? 'Direct chat');
  const subtitle = isCommunity
    ? 'Community Chat'
    : isGroup
      ? `Activity Chat · ${activityQuery.data?.joinedCount ?? 'Plan'}${activityQuery.data ? ' joined' : ''}`
      : `Connected · Mutual: ${peerConnection?.latestSharedPlanTitle ?? 'Direct message'}`;
  const meetupVenue = activityQuery.data?.venueName ?? summary?.activityMeta?.venueName;
  const meetupTime = activityQuery.data?.startTime ?? summary?.activityMeta?.startTime;

  if (summaryQuery.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader variant="stickyBar" title="Chat" onBackPress={() => router.back()} />
        <View style={styles.loading}>
          <SkeletonLoader variant="card" count={5} accessibilityLabel="Loading conversation" />
        </View>
      </View>
    );
  }

  if (!summary) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader variant="stickyBar" title="Chat" onBackPress={() => router.back()} />
        <EmptyState
          title="Conversation unavailable"
          message={
            offline
              ? 'Reconnect to open this conversation.'
              : 'This conversation may have ended or is no longer available.'
          }
          iconName="chat_bubble"
          primaryActionLabel="Try again"
          onPrimaryAction={() => void summaryQuery.refetch()}
          carded={false}
          style={styles.unavailable}
        />
      </View>
    );
  }

  const icebreakers = isCommunity
    ? [
        'Hey everyone! Glad to join this Pune community.',
        'Any upcoming meetups this weekend?',
        'Looking forward to planning something together soon!',
      ]
    : isGroup
      ? [
          'Hey everyone! Looking forward to this plan.',
          'Where near the entrance should we meet?',
          'On my way — see you all soon!',
        ]
      : [
          'Hey! Looking forward to catching up in Pune.',
          'Are you still free for a plan this week?',
          'Where would be easiest to meet up?',
        ];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 52 : 0}
      testID="screen-SCR-MSG-02"
    >
      <TopAppHeader
        variant="stickyBar"
        title={title}
        onBackPress={() => router.back()}
        rightSlot={
          <>
            {isGroup ? (
              <IconButton
                iconName="groups"
                accessibilityLabel="View chat members"
                surface="neutral"
                onPress={openParticipants}
                testID="chat-participants"
              />
            ) : null}
            <IconButton
              iconName="info"
              accessibilityLabel={isGroup ? 'View chat details and shared media' : 'View profile'}
              surface="neutral"
              onPress={() => {
                if (isGroup) {
                  openDetails();
                } else if (summary.peerUser?.userId) {
                  router.push({
                    pathname: '/people/[userId]',
                    params: { userId: summary.peerUser.userId },
                  });
                } else {
                  openDetails();
                }
              }}
              testID="chat-info"
            />
            <IconButton
              iconName="more_vert"
              accessibilityLabel="Conversation options"
              surface="neutral"
              onPress={() => setActionsVisible(true)}
              testID="chat-options"
            />
          </>
        }
      />
      <View style={styles.subtitleRow}>
        {!isGroup && summary.peerUser ? (
          <Avatar name={summary.peerUser.displayName} uri={summary.peerUser.avatarUrl} size={28} />
        ) : null}
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.secondary }]}>
          {subtitle}
        </Text>
        {summary.isMuted ? (
          <AppIcon name="notifications_off" size={18} color={colors.onSurfaceVariant} />
        ) : null}
      </View>
      <OfflineStatusBanner
        visible={offline}
        message="Offline — messages will fail until reconnected"
      />

      {summary.type === 'ACTIVITY_GROUP' && meetupVenue && meetupTime ? (
        <PinnedMeetupBanner
          venueName={meetupVenue}
          startTime={meetupTime}
          onPress={() => router.push({ pathname: '/activities/[id]', params: { id: activityId } })}
        />
      ) : null}
      {isGroup && containsHiddenMessages ? <BlockedGroupNotice /> : null}
      {readOnly ? (
        <View
          style={[
            styles.readOnlyBanner,
            { backgroundColor: colors.warningContainer, borderRadius: radii.lg },
          ]}
        >
          <AppIcon name="lock" size={18} color={colors.onWarningContainer} />
          <Text
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
          >
            {summary.status === 'ARCHIVED'
              ? 'This activity was cancelled — chat archived'
              : summary.status === 'LOCKED'
                ? 'Messaging is locked'
                : 'This conversation is read-only'}
          </Text>
        </View>
      ) : null}

      {messagesQuery.isError && messages.length > 0 ? (
        <Text
          accessibilityRole="alert"
          style={[
            getTextStyle('label-sm', fontsLoaded),
            styles.staleNotice,
            { color: colors.onSurfaceVariant },
          ]}
        >
          Showing saved messages. Reconnect to catch up.
        </Text>
      ) : null}

      {!messagesQuery.isPending && !messagesQuery.isError && messages.length === 0 ? (
        <View style={styles.emptyIcebreakerContainer} testID="chat-message-list">
          <EmptyState
            title={isGroup ? 'Say hello to the group!' : `Say hello to ${title}`}
            message={
              isGroup
                ? 'Use this chat to introduce yourself and coordinate meetup details.'
                : 'Break the ice with a friendly opener to coordinate your meetup.'
            }
            iconName="chat_bubble_outline"
            carded={false}
          />
          {!readOnly ? (
            <View style={styles.icebreakerChips} testID="chat-empty-icebreakers">
              {icebreakers.map((starter) => (
                <Pressable
                  key={starter}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Send icebreaker: ${starter}`}
                  onPress={() => updateDraft(starter)}
                  style={({ pressed }) => [
                    styles.icebreakerChip,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.full,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                    {starter}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={messages}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={[
            styles.messageList,
            messages.length === 0 && styles.messageListEmpty,
          ]}
          ItemSeparatorComponent={MessageSeparator}
          ListEmptyComponent={
            messagesQuery.isPending ? (
              <View style={styles.loadingMessages}>
                <SkeletonLoader variant="card" count={4} accessibilityLabel="Loading messages" />
              </View>
            ) : (
              <EmptyState
                title="Messages didn’t load"
                message="Check your connection and try again."
                iconName="chat_bubble"
                primaryActionLabel="Try again"
                onPrimaryAction={() => void messagesQuery.refetch()}
                carded={false}
              />
            )
          }
          onEndReached={() => {
            if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
              void messagesQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            messagesQuery.isFetchingNextPage ? <SkeletonLoader variant="card" count={1} /> : undefined
          }
          testID="chat-message-list"
        />
      )}

      {roomSocket.remoteTypingName && !readOnly ? (
        <Text
          style={[
            getTextStyle('label-sm', fontsLoaded),
            styles.typing,
            { color: colors.onSurfaceVariant },
          ]}
        >
          {roomSocket.remoteTypingName} is typing…
        </Text>
      ) : null}

      {stagedPhoto && !readOnly ? (
        <View
          style={[
            styles.stagedBar,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderTopColor: colors.outlineVariant,
            },
          ]}
          testID="chat-staged-photo"
        >
          <Image
            source={{ uri: stagedPhoto.localUri || stagedPhoto.publicUrl }}
            style={[styles.stagedThumb, { borderRadius: radii.sm }]}
            contentFit="cover"
          />
          <Text
            style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface, flex: 1 }]}
          >
            Photo ready to send
          </Text>
          <IconButton
            iconName="close"
            accessibilityLabel="Remove staged photo"
            size="compact"
            surface="neutral"
            onPress={() => setStagedPhoto(null)}
          />
        </View>
      ) : null}

      {readOnly ? (
        <View
          style={[
            styles.composer,
            { backgroundColor: colors.surfaceContainerLow, borderTopColor: colors.outlineVariant },
          ]}
        >
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Messaging is read-only
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.composer,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderTopColor: colors.outlineVariant,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          <IconButton
            iconName="photo_library"
            accessibilityLabel="Attach photo"
            surface="neutral"
            disabled={offline || uploadingPhoto || sendMutation.isPending}
            loading={uploadingPhoto}
            onPress={() => void handleAttachPhoto()}
            testID="chat-attach-photo"
          />
          <View
            style={[
              styles.inputPill,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.full,
              },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={updateDraft}
              multiline
              editable={!offline && !sendMutation.isPending}
              placeholder="Coordinate meetup details..."
              placeholderTextColor={colors.onSurfaceVariant}
              accessibilityLabel="Message"
              accessibilityHint="Plain text, up to 1,000 characters"
              style={[
                getTextStyle('body-md', fontsLoaded),
                styles.input,
                { color: colors.onSurface },
              ]}
              testID="chat-composer"
            />
            {characterCount > 800 ? (
              <Text
                style={[
                  getTextStyle('mono-sm', fontsLoaded),
                  styles.remaining,
                  { color: characterCount > 1000 ? colors.error : colors.onSurfaceVariant },
                ]}
              >
                {1000 - characterCount}
              </Text>
            ) : null}
          </View>
          <IconButton
            iconName="send"
            accessibilityLabel="Send message"
            surface="primary"
            size="floating"
            disabled={sendDisabled}
            loading={sendMutation.isPending}
            onPress={sendDraft}
            testID="chat-send"
          />
        </View>
      )}

      <BottomSheet
        visible={actionsVisible}
        onClose={() => setActionsVisible(false)}
        title="Conversation options"
        testID="conversation-options-sheet"
      >
        <View style={styles.menuOptions}>
          <Button
            label="Chat details & shared media"
            variant="secondary"
            fullWidth
            onPress={openDetails}
          />
          {canPostAnnouncement ? (
            <Button
              label="Post announcement"
              variant="secondary"
              iconName="campaign"
              fullWidth
              onPress={() => {
                setActionsVisible(false);
                setAnnouncementVisible(true);
              }}
              testID="chat-post-announcement-action"
            />
          ) : null}
          <Button
            label={summary.isMuted ? 'Notification settings' : 'Mute notifications'}
            variant="secondary"
            fullWidth
            onPress={() => {
              setActionsVisible(false);
              setMuteVisible(true);
            }}
          />
          {activityId ? (
            <Button
              label="View plan participants"
              variant="secondary"
              fullWidth
              onPress={openParticipants}
            />
          ) : isCommunity && communityId ? (
            <Button
              label="Open community"
              variant="secondary"
              fullWidth
              onPress={() => {
                setActionsVisible(false);
                router.push(`/communities/${communityId}` as Href);
              }}
            />
          ) : summary.peerUser ? (
            <Button
              label="View connection profile"
              variant="secondary"
              fullWidth
              onPress={() => {
                setActionsVisible(false);
                router.push({
                  pathname: '/people/[userId]',
                  params: { userId: summary.peerUser?.userId ?? '' },
                });
              }}
            />
          ) : null}
          <Button
            label="Report conversation"
            variant="tertiary"
            fullWidth
            onPress={() => {
              setActionsVisible(false);
              if (reportableMessage?.sender) {
                router.push({
                  pathname: '/safety/report',
                  params: {
                    targetType: 'MESSAGE',
                    targetId: reportableMessage.id,
                    targetLabel: 'message in this conversation',
                    reportedUserId: reportableMessage.sender.userId,
                  },
                } as unknown as Href);
              } else if (summary.peerUser) {
                router.push({
                  pathname: '/safety/report',
                  params: {
                    targetType: 'USER',
                    targetId: summary.peerUser.userId,
                    targetLabel: summary.peerUser.displayName,
                    reportedUserId: summary.peerUser.userId,
                  },
                } as unknown as Href);
              } else {
                showToast({ message: 'There isn’t a member message available to report yet.' });
              }
            }}
          />
          {!isGroup && summary.peerUser ? (
            <Button
              label="Block user"
              variant="tertiary"
              fullWidth
              onPress={() => {
                setActionsVisible(false);
                setBlockTarget({
                  userId: summary.peerUser?.userId ?? '',
                  displayName: summary.peerUser?.displayName ?? 'this person',
                });
              }}
            />
          ) : null}
        </View>
      </BottomSheet>
      <ConfirmDialog
        visible={blockTarget !== null}
        title={`Block ${blockTarget?.displayName ?? 'this person'}?`}
        message="This removes any connection, withdraws pending requests, hides this profile, and locks your direct chat."
        confirmLabel="Block user"
        destructive
        loading={blockMutation.isPending}
        onCancel={() => setBlockTarget(null)}
        onConfirm={() => {
          if (!blockTarget?.userId) return;
          void blockMutation
            .mutateAsync(blockTarget.userId)
            .then(() => {
              setBlockTarget(null);
              showToast({ message: `${blockTarget.displayName} was blocked.` });
              router.replace('/safety' as Href);
            })
            .catch(() =>
              showToast({ message: 'We couldn’t block this person. Please try again.' }),
            );
        }}
      />
      <MuteDurationSheet
        visible={muteVisible}
        muted={summary.isMuted}
        loading={muteMutation.isPending}
        onClose={() => setMuteVisible(false)}
        onSelect={changeMute}
      />
      <BottomSheet
        visible={announcementVisible}
        title="Post group announcement"
        onClose={() => setAnnouncementVisible(false)}
        testID="chat-announcement-sheet"
      >
        <View style={styles.menuOptions}>
          <TextInputField
            label="Announcement"
            placeholder="Share an important update, meetup landmark, or schedule reminder..."
            value={announcementBody}
            onChangeText={setAnnouncementBody}
            multiline
            maxLength={1000}
            showCharCount
            testID="chat-announcement-input"
          />
          <Button
            label="Send announcement"
            iconName="campaign"
            fullWidth
            disabled={!announcementBody.trim() || sendAnnouncementMutation.isPending}
            loading={sendAnnouncementMutation.isPending}
            onPress={() => void submitAnnouncement()}
            testID="chat-announcement-submit"
          />
        </View>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

function MessageSeparator(): React.JSX.Element {
  return <View style={styles.messageSeparator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { paddingHorizontal: 16, paddingTop: 18, gap: 10 },
  unavailable: { flex: 1, justifyContent: 'center', marginHorizontal: 16 },
  subtitleRow: {
    minHeight: 36,
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  readOnlyBanner: {
    marginHorizontal: 16,
    marginVertical: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  staleNotice: { paddingHorizontal: 16, paddingVertical: 5 },
  messageList: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    justifyContent: 'flex-start',
  },
  messageListEmpty: { justifyContent: 'center' },
  emptyIcebreakerContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 16,
  },
  icebreakerChips: {
    gap: 8,
    alignItems: 'center',
  },
  icebreakerChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageSeparator: { height: 14 },
  loadingMessages: { gap: 10, paddingVertical: 16 },
  typing: { paddingHorizontal: 16, paddingVertical: 4 },
  stagedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stagedThumb: {
    width: 40,
    height: 40,
  },
  composer: {
    minHeight: 66,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputPill: {
    flex: 1,
    minHeight: 46,
    maxHeight: 132,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: { flex: 1, minHeight: 24, maxHeight: 108, padding: 0, textAlignVertical: 'center' },
  remaining: { alignSelf: 'flex-end', fontSize: 10 },
  menuOptions: { gap: 10, paddingBottom: 8 },
});
