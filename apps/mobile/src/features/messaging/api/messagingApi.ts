import { apiClient } from '../../../shared/api/client';
import type { ApiPage } from '../../../shared/api/types';

export interface ConversationMessageSummary {
  id: string;
  kind: 'TEXT' | 'SYSTEM';
  systemEventType: string | null;
  body: string | null;
  createdAt: string | null;
  sender: { userId: string; displayName: string | null; avatarUrl: string | null } | null;
  isHiddenBlockedUser: boolean;
}

export interface ChatMessage extends ConversationMessageSummary {
  conversationId: string;
  clientMessageId?: string;
  deliveryState?: 'sending' | 'sent' | 'failed';
}

export interface ChatMessageResponse extends ConversationMessageSummary {
  idempotent?: boolean;
}

export interface ConversationSummary {
  conversationId: string;
  type: 'ACTIVITY_GROUP' | 'DIRECT';
  status: 'ACTIVE' | 'READ_ONLY' | 'ARCHIVED' | 'LOCKED';
  unreadCount: number;
  isMuted: boolean;
  mutedUntil: string | null;
  lastMessage: ConversationMessageSummary | null;
  activityMeta: {
    activityId: string;
    title: string;
    startTime: string | null;
    venueName: string | null;
    status: string;
  } | null;
  peerUser: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    neighborhood: { id: string; name: string; zone: string } | null;
  } | null;
}

export interface CreateDirectConversationResponse {
  conversationId: string;
  type: 'DIRECT';
  status: 'ACTIVE';
}

export const messagingApi = {
  conversations: (query: string, cursor?: string | null, signal?: AbortSignal) =>
    apiClient.getPage<ConversationSummary>('/conversations', {
      query: { filter: 'all', q: query || undefined, cursor: cursor ?? undefined, limit: 50 },
      signal,
    }),
  createDirect: (targetUserId: string) =>
    apiClient.post<CreateDirectConversationResponse>('/conversations/direct', { targetUserId }),
  conversation: (conversationId: string, signal?: AbortSignal) =>
    apiClient.get<ConversationSummary>(`/conversations/${conversationId}`, { signal }),
  messages: (
    conversationId: string,
    options?: { cursor?: string | null; afterMessageId?: string; signal?: AbortSignal },
  ) =>
    apiClient.getPage<ConversationMessageSummary>(`/conversations/${conversationId}/messages`, {
      query: {
        cursor: options?.cursor ?? undefined,
        afterMessageId: options?.afterMessageId,
        limit: 50,
      },
      signal: options?.signal,
    }),
  sendMessage: (conversationId: string, body: string, clientMessageId: string) =>
    apiClient.post<ChatMessageResponse>(`/conversations/${conversationId}/messages`, {
      body,
      clientMessageId,
    }),
  markRead: (conversationId: string, lastReadMessageId: string) =>
    apiClient.post<{ unreadCount: 0; lastReadAt: string }>(
      `/conversations/${conversationId}/read`,
      {
        lastReadMessageId,
      },
    ),
  mute: (conversationId: string, duration: '8H' | '1W' | 'FOREVER' | 'UNMUTE') =>
    apiClient.patch<{ mutedUntil: string | null }>(`/conversations/${conversationId}/mute`, {
      duration,
    }),
};

export type ConversationPage = ApiPage<ConversationSummary>;
