import type { InboxFilter, SharedMediaItemDto } from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';
import type { ApiPage } from '../../../shared/api/types';

export interface ConversationMessageSummary {
  id: string;
  kind: 'TEXT' | 'SYSTEM' | 'ANNOUNCEMENT';
  systemEventType: string | null;
  body: string | null;
  attachmentAssetId?: string | null;
  attachmentUrl?: string | null;
  attachmentMime?: string | null;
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
  type: 'ACTIVITY_GROUP' | 'COMMUNITY' | 'DIRECT';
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
    description?: string | null;
    visibility?: string | null;
    hostUserId?: string | null;
    joinedCount?: number;
    maxParticipants?: number;
  } | null;
  communityMeta?: {
    communityId: string;
    slug: string;
    name: string;
    coverUrl: string | null;
    description?: string | null;
    visibility?: string | null;
    memberCount?: number;
    maxMembers?: number | null;
    isOpenForJoining?: boolean;
  } | null;
  peerUser: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    neighborhood: { id: string; name: string; zone: string } | null;
  } | null;
}

export interface ConversationMemberDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  joinedAt: string;
}

export interface SharedMediaResponse {
  photos: SharedMediaItemDto[];
  links: Array<{
    messageId: string;
    url: string;
    body: string;
    senderName: string | null;
    createdAt: string;
  }>;
}

export interface CreateDirectConversationResponse {
  conversationId: string;
  type: 'DIRECT';
  status: 'ACTIVE';
}

export const messagingApi = {
  conversations: (
    query: string,
    cursor?: string | null,
    signal?: AbortSignal,
    filter: InboxFilter = 'all',
  ) =>
    apiClient.getPage<ConversationSummary>('/conversations', {
      query: { filter, q: query || undefined, cursor: cursor ?? undefined, limit: 50 },
      signal,
    }),
  createDirect: (targetUserId: string) =>
    apiClient.post<CreateDirectConversationResponse>('/conversations/direct', { targetUserId }),
  conversation: (conversationId: string, signal?: AbortSignal) =>
    apiClient.get<ConversationSummary>(`/conversations/${conversationId}`, { signal }),
  members: (conversationId: string, signal?: AbortSignal) =>
    apiClient.get<{ items: ConversationMemberDto[] }>(`/conversations/${conversationId}/members`, {
      signal,
    }),
  sharedMedia: (conversationId: string, signal?: AbortSignal) =>
    apiClient.get<SharedMediaResponse>(`/conversations/${conversationId}/media`, { signal }),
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
  sendMessage: (
    conversationId: string,
    body: string,
    clientMessageId: string,
    attachmentAssetId?: string,
  ) =>
    apiClient.post<ChatMessageResponse>(`/conversations/${conversationId}/messages`, {
      body,
      clientMessageId,
      ...(attachmentAssetId ? { attachmentAssetId } : {}),
    }),
  sendAnnouncement: (conversationId: string, body: string) =>
    apiClient.post<ChatMessageResponse>(`/conversations/${conversationId}/announcements`, {
      body,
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
