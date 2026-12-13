import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import type { ApiPage } from '../../../shared/api/types';
import { useAuthStore } from '../../auth/store/authStore';
import { messagingApi, type ChatMessage, type ConversationSummary } from '../api/messagingApi';
import {
  asChatMessage,
  chatMessageQueryKeys,
  chatMessagesFromCache,
  SocketMessageRejectedError,
  upsertChatMessage,
} from './useChatMessages';
import { useSocketConnection, type RealtimeSocket } from './useSocketConnection';

interface SocketMessagePayload {
  id: string;
  conversationId: string;
  kind: 'TEXT' | 'SYSTEM';
  sender: { id: string; displayName: string | null; avatarUrl: string | null } | null;
  body: string | null;
  attachmentAssetId?: string | null;
  attachmentUrl?: string | null;
  attachmentMime?: string | null;
  clientMessageId?: string;
  createdAt: string;
  isHiddenBlockedUser: boolean;
}

interface SocketSystemPayload {
  messageId: string;
  conversationId: string;
  eventType: string;
  body: string;
  createdAt: string;
}

interface SocketReadPayload {
  conversationId: string;
  unreadCount: number;
}

interface SocketTypingPayload {
  conversationId: string;
  userId: string;
  displayName: string;
  isTyping: boolean;
}

function normalizeSocketMessage(payload: SocketMessagePayload): ChatMessage {
  return {
    id: payload.id,
    conversationId: payload.conversationId,
    clientMessageId: payload.clientMessageId,
    kind: payload.kind,
    systemEventType: null,
    body: payload.body,
    attachmentAssetId: payload.attachmentAssetId ?? null,
    attachmentUrl: payload.attachmentUrl ?? null,
    attachmentMime: payload.attachmentMime ?? null,
    createdAt: payload.createdAt,
    sender: payload.sender
      ? {
          userId: payload.sender.id,
          displayName: payload.sender.displayName,
          avatarUrl: payload.sender.avatarUrl,
        }
      : null,
    isHiddenBlockedUser: payload.isHiddenBlockedUser,
    deliveryState: 'sent',
  };
}

function upsertConversationSummary(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  update: (conversation: ConversationSummary) => ConversationSummary,
): void {
  queryClient.setQueriesData<InfiniteData<ApiPage<ConversationSummary>, string | null>>(
    { queryKey: ['inbox', 'conversations'] },
    (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                item.conversationId === conversationId ? update(item) : item,
              ),
            })),
          }
        : data,
  );
}

async function fetchCatchUp(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
): Promise<void> {
  const queryKey = chatMessageQueryKeys.list(conversationId);
  const cached = chatMessagesFromCache(
    queryClient.getQueryData(queryKey) as
      InfiniteData<ApiPage<ChatMessage>, string | null> | undefined,
  );
  const lastServerMessage = [...cached]
    .reverse()
    .find((message) => !message.id.startsWith('local:'));
  if (!lastServerMessage) {
    const initialPage = await messagingApi.messages(conversationId);
    for (const message of initialPage.items) {
      upsertChatMessage(queryClient, conversationId, asChatMessage(conversationId, message));
    }
    return;
  }
  let page = await messagingApi.messages(conversationId, {
    afterMessageId: lastServerMessage.id,
  });
  let pageCount = 0;
  while (true) {
    for (const message of page.items) {
      upsertChatMessage(queryClient, conversationId, asChatMessage(conversationId, message));
    }
    pageCount += 1;
    if (!page.hasMore || !page.cursor || pageCount >= 20) break;
    page = await messagingApi.messages(conversationId, { cursor: page.cursor });
  }
}

function sendOverSocket(
  socket: RealtimeSocket,
  conversationId: string,
  body: string,
  clientMessageId: string,
  optimistic: ChatMessage,
): Promise<ChatMessage> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('Socket acknowledgement timed out.')), 8_000);
    const cleanup = () => {
      clearTimeout(timeout);
      socket.off('message:ack', onAck);
      socket.off('message:error', onError);
    };
    const finish = (
      error?: Error,
      ack?: { clientMessageId: string; messageId: string; createdAt: string },
    ) => {
      cleanup();
      if (error) reject(error);
      else if (ack) {
        resolve({
          ...optimistic,
          id: ack.messageId,
          createdAt: ack.createdAt,
          deliveryState: 'sent',
        });
      } else reject(new Error('Message acknowledgement was empty.'));
    };
    const onAck = (ack: { clientMessageId: string; messageId: string; createdAt: string }) => {
      if (ack.clientMessageId === clientMessageId) finish(undefined, ack);
    };
    const onError = (error: { clientMessageId: string | null; code: string; message: string }) => {
      if (error.clientMessageId === clientMessageId) {
        finish(new SocketMessageRejectedError(error.code, error.message));
      }
    };
    socket.on('message:ack', onAck);
    socket.on('message:error', onError);
    socket.emit('message:send', { conversationId, clientMessageId, body });
  });
}

export function useChatRoomSocket(
  conversationId: string,
  enabled: boolean,
): {
  socket: RealtimeSocket | null;
  connected: boolean;
  joined: boolean;
  remoteTypingName: string | null;
  sendMessage: (
    body: string,
    clientMessageId: string,
    optimistic: ChatMessage,
  ) => Promise<ChatMessage>;
} {
  const queryClient = useQueryClient();
  const currentUserId = useAuthStore((state) => state.userMeta?.id);
  const { socket, connected } = useSocketConnection(enabled);
  const [joined, setJoined] = useState(false);
  const [remoteTypingName, setRemoteTypingName] = useState<string | null>(null);
  const joinedRef = useRef(false);
  const lastSocketIdRef = useRef<string | null>(null);
  const catchUpRef = useRef<Promise<void> | null>(null);
  const remoteTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!socket) return undefined;
    const onMessage = (payload: SocketMessagePayload) => {
      if (payload.conversationId !== conversationId) return;
      upsertChatMessage(queryClient, conversationId, normalizeSocketMessage(payload));
      if (payload.sender?.id !== currentUserId) {
        upsertConversationSummary(queryClient, conversationId, (conversation) => ({
          ...conversation,
          unreadCount: conversation.unreadCount + 1,
          lastMessage: {
            id: payload.id,
            kind: payload.kind,
            systemEventType: null,
            body: payload.body,
            createdAt: payload.createdAt,
            sender: payload.sender
              ? {
                  userId: payload.sender.id,
                  displayName: payload.sender.displayName,
                  avatarUrl: payload.sender.avatarUrl,
                }
              : null,
            isHiddenBlockedUser: payload.isHiddenBlockedUser,
          },
        }));
      }
    };
    const onSystemMessage = (payload: SocketSystemPayload) => {
      if (payload.conversationId !== conversationId) return;
      upsertChatMessage(queryClient, conversationId, {
        id: payload.messageId,
        conversationId,
        kind: 'SYSTEM',
        systemEventType: payload.eventType,
        body: payload.body,
        createdAt: payload.createdAt,
        sender: null,
        isHiddenBlockedUser: false,
        deliveryState: 'sent',
      });
      void queryClient.invalidateQueries({ queryKey: ['inbox'] });
    };
    const onMessageAck = (payload: {
      clientMessageId: string;
      messageId: string;
      createdAt: string;
    }) => {
      const cached = chatMessagesFromCache(
        queryClient.getQueryData(chatMessageQueryKeys.list(conversationId)) as
          InfiniteData<ApiPage<ChatMessage>, string | null> | undefined,
      ).find((message) => message.clientMessageId === payload.clientMessageId);
      if (cached) {
        upsertChatMessage(queryClient, conversationId, {
          ...cached,
          id: payload.messageId,
          createdAt: payload.createdAt,
          deliveryState: 'sent',
        });
      }
    };
    const onMessageError = (payload: { clientMessageId: string | null }) => {
      if (!payload.clientMessageId) return;
      const cached = chatMessagesFromCache(
        queryClient.getQueryData(chatMessageQueryKeys.list(conversationId)) as
          InfiniteData<ApiPage<ChatMessage>, string | null> | undefined,
      ).find((message) => message.clientMessageId === payload.clientMessageId);
      if (cached) {
        upsertChatMessage(queryClient, conversationId, { ...cached, deliveryState: 'failed' });
      }
    };
    const onRead = (payload: SocketReadPayload) => {
      if (payload.conversationId !== conversationId) return;
      upsertConversationSummary(queryClient, conversationId, (conversation) => ({
        ...conversation,
        unreadCount: payload.unreadCount,
      }));
    };
    const onTyping = (payload: SocketTypingPayload) => {
      if (payload.conversationId !== conversationId || payload.userId === currentUserId) return;
      if (remoteTypingTimerRef.current) clearTimeout(remoteTypingTimerRef.current);
      if (payload.isTyping) {
        setRemoteTypingName(payload.displayName);
        remoteTypingTimerRef.current = setTimeout(() => setRemoteTypingName(null), 4_500);
      } else {
        setRemoteTypingName(null);
      }
    };

    socket.on('message:new', onMessage);
    socket.on('conversation:system_event', onSystemMessage);
    socket.on('message:ack', onMessageAck);
    socket.on('message:error', onMessageError);
    socket.on('conversation:read', onRead);
    socket.on('typing:start', onTyping);
    socket.on('typing:stop', onTyping);
    return () => {
      socket.off('message:new', onMessage);
      socket.off('conversation:system_event', onSystemMessage);
      socket.off('message:ack', onMessageAck);
      socket.off('message:error', onMessageError);
      socket.off('conversation:read', onRead);
      socket.off('typing:start', onTyping);
      socket.off('typing:stop', onTyping);
      if (remoteTypingTimerRef.current) clearTimeout(remoteTypingTimerRef.current);
      socket.emit('conversation:leave', { conversationId });
    };
  }, [conversationId, currentUserId, queryClient, socket]);

  useEffect(() => {
    if (!socket || !connected) {
      joinedRef.current = false;
      setJoined(false);
      return undefined;
    }

    let disposed = false;
    const hadConnectedBefore = lastSocketIdRef.current !== null;
    const timer = setTimeout(() => {
      if (!disposed) {
        joinedRef.current = false;
        setJoined(false);
      }
    }, 6_000);
    const onJoinAck = (payload: {
      event?: string;
      data?: { conversationId?: string; joined?: boolean };
      conversationId?: string;
      joined?: boolean;
    }) => {
      const response = payload.data ?? payload;
      if (response.conversationId !== conversationId || response.joined !== true) return;
      clearTimeout(timer);
      if (disposed) return;
      joinedRef.current = true;
      setJoined(true);
      lastSocketIdRef.current = socket.id ?? 'connected';
      if (
        hadConnectedBefore ||
        !chatMessagesFromCache(
          queryClient.getQueryData(chatMessageQueryKeys.list(conversationId)) as
            InfiniteData<ApiPage<ChatMessage>, string | null> | undefined,
        ).some((message) => !message.id.startsWith('local:'))
      ) {
        catchUpRef.current ??= fetchCatchUp(queryClient, conversationId).finally(() => {
          catchUpRef.current = null;
        });
      }
    };
    const onRoomError = (payload: { conversationId?: string }) => {
      if (payload.conversationId === conversationId) {
        clearTimeout(timer);
        joinedRef.current = false;
        setJoined(false);
      }
    };

    socket.on('conversation:join:ack', onJoinAck);
    socket.on('conversation:error', onRoomError);
    socket.emit('conversation:join', { conversationId });
    return () => {
      disposed = true;
      clearTimeout(timer);
      socket.off('conversation:join:ack', onJoinAck);
      socket.off('conversation:error', onRoomError);
      joinedRef.current = false;
      setJoined(false);
    };
  }, [connected, conversationId, queryClient, socket]);

  useEffect(() => {
    if (!enabled) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      catchUpRef.current ??= fetchCatchUp(queryClient, conversationId).finally(() => {
        catchUpRef.current = null;
      });
    });
    return () => subscription.remove();
  }, [conversationId, enabled, queryClient]);

  const sendMessage = useCallback(
    (body: string, clientMessageId: string, optimistic: ChatMessage) => {
      if (socket?.connected && joinedRef.current) {
        return sendOverSocket(socket, conversationId, body, clientMessageId, optimistic);
      }
      return Promise.reject(new Error('Realtime chat is unavailable.'));
    },
    [conversationId, socket],
  );

  return { socket, connected, joined, remoteTypingName, sendMessage };
}
