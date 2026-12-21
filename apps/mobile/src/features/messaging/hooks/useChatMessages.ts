import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useAuthStore } from '../../auth/store/authStore';
import type { ApiPage } from '../../../shared/api/types';
import {
  messagingApi,
  type ChatMessage,
  type ConversationSummary,
  type ConversationMessageSummary,
} from '../api/messagingApi';

export const chatMessageQueryKeys = {
  list: (conversationId: string) => ['chat', 'messages', conversationId] as const,
  conversation: (conversationId: string) => ['chat', 'conversation', conversationId] as const,
  members: (conversationId: string) => ['chat', 'members', conversationId] as const,
  media: (conversationId: string) => ['chat', 'media', conversationId] as const,
};

type ChatMessagePages = InfiniteData<ApiPage<ChatMessage>, string | null>;

function byCreatedAt(messages: ChatMessage[]): ChatMessage[] {
  return messages.sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    return aTime - bTime || a.id.localeCompare(b.id);
  });
}

export function upsertChatMessage(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  incoming: ChatMessage,
): void {
  const queryKey = chatMessageQueryKeys.list(conversationId);
  queryClient.setQueryData<ChatMessagePages>(queryKey, (current) => {
    const pages = current?.pages ?? [{ items: [], cursor: null, hasMore: false }];
    const pageParams = current?.pageParams ?? [null];
    let found = false;
    const updatedPages = pages.map((page) => ({
      ...page,
      items: byCreatedAt(
        page.items.map((message) => {
          if (
            message.id !== incoming.id &&
            (!incoming.clientMessageId || message.clientMessageId !== incoming.clientMessageId)
          ) {
            return message;
          }
          found = true;
          return {
            ...message,
            ...incoming,
            clientMessageId: incoming.clientMessageId ?? message.clientMessageId,
            deliveryState: incoming.deliveryState ?? message.deliveryState,
          };
        }),
      ),
    }));

    if (!found) {
      const first = updatedPages[0] ?? { items: [], cursor: null, hasMore: false };
      updatedPages[0] = { ...first, items: byCreatedAt([...first.items, incoming]) };
    }
    return { pages: updatedPages, pageParams };
  });
}

export function chatMessagesFromCache(
  data: { pages: readonly { items: readonly ChatMessage[] }[] } | undefined,
): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const page of data?.pages ?? []) {
    for (const message of page.items) byId.set(message.id, message);
  }
  return byCreatedAt([...byId.values()]);
}

export function useChatMessagesQuery(conversationId: string) {
  return useInfiniteQuery({
    queryKey: chatMessageQueryKeys.list(conversationId),
    queryFn: async ({ pageParam, signal }) => {
      const page = await messagingApi.messages(conversationId, { cursor: pageParam, signal });
      return {
        ...page,
        items: page.items.map((message) => ({ ...message, conversationId })),
      };
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    enabled: conversationId.length > 0,
    staleTime: 10_000,
    retry: 1,
  });
}

export function useConversationSummaryQuery(conversationId: string) {
  return useQuery({
    queryKey: chatMessageQueryKeys.conversation(conversationId),
    queryFn: ({ signal }) => messagingApi.conversation(conversationId, signal),
    enabled: conversationId.length > 0,
    staleTime: 15_000,
  });
}

export function useConversationMembersQuery(conversationId: string) {
  return useQuery({
    queryKey: chatMessageQueryKeys.members(conversationId),
    queryFn: ({ signal }) => messagingApi.members(conversationId, signal),
    enabled: conversationId.length > 0,
    staleTime: 30_000,
  });
}

export function useConversationSharedMediaQuery(conversationId: string) {
  return useQuery({
    queryKey: chatMessageQueryKeys.media(conversationId),
    queryFn: ({ signal }) => messagingApi.sharedMedia(conversationId, signal),
    enabled: conversationId.length > 0,
    staleTime: 15_000,
  });
}

export function useMuteConversationMutation(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (duration: '8H' | '1W' | 'FOREVER' | 'UNMUTE') =>
      messagingApi.mute(conversationId, duration),
    onSuccess: async (result) => {
      const isMuted =
        result.mutedUntil !== null && new Date(result.mutedUntil).getTime() > Date.now();
      queryClient.setQueryData<ConversationSummary>(
        chatMessageQueryKeys.conversation(conversationId),
        (current) => (current ? { ...current, isMuted, mutedUntil: result.mutedUntil } : current),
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
                      ? { ...item, isMuted, mutedUntil: result.mutedUntil }
                      : item,
                  ),
                })),
              }
            : data,
      );
      await queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
  });
}

export class SocketMessageRejectedError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'SocketMessageRejectedError';
  }
}

export interface SendChatMessageInput {
  body: string;
  clientMessageId: string;
  attachmentAssetId?: string;
  attachmentPreviewUrl?: string;
  sendViaSocket:
    | ((body: string, clientMessageId: string, optimistic: ChatMessage) => Promise<ChatMessage>)
    | null;
}

export function useSendChatMessageMutation(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SendChatMessageInput): Promise<ChatMessage> => {
      const body = input.body.trim();
      const clientMessageId = input.clientMessageId;
      const currentUser = useAuthStore.getState().userMeta;
      const optimistic: ChatMessage = {
        id: `local:${clientMessageId}`,
        conversationId,
        clientMessageId,
        kind: 'TEXT',
        systemEventType: null,
        body,
        attachmentAssetId: input.attachmentAssetId ?? null,
        attachmentUrl: input.attachmentPreviewUrl ?? null,
        createdAt: new Date().toISOString(),
        sender: currentUser
          ? { userId: currentUser.id, displayName: currentUser.displayName, avatarUrl: null }
          : null,
        isHiddenBlockedUser: false,
        deliveryState: 'sending',
      };

      if (input.sendViaSocket && !input.attachmentAssetId) {
        try {
          return await input.sendViaSocket(body, clientMessageId, optimistic);
        } catch (error) {
          if (error instanceof SocketMessageRejectedError) throw error;
          // A lost acknowledgement may follow a successful commit. REST retries with the same
          // clientMessageId, so the database returns the original message instead of duplicating it.
        }
      }

      const response = await messagingApi.sendMessage(
        conversationId,
        body,
        clientMessageId,
        input.attachmentAssetId,
      );
      return {
        ...response,
        conversationId,
        clientMessageId,
        deliveryState: 'sent',
      };
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: chatMessageQueryKeys.list(conversationId) });
      const clientMessageId = input.clientMessageId;
      const currentUser = useAuthStore.getState().userMeta;
      upsertChatMessage(queryClient, conversationId, {
        id: `local:${clientMessageId}`,
        conversationId,
        clientMessageId,
        kind: 'TEXT',
        systemEventType: null,
        body: input.body.trim(),
        attachmentAssetId: input.attachmentAssetId ?? null,
        attachmentUrl: input.attachmentPreviewUrl ?? null,
        createdAt: new Date().toISOString(),
        sender: currentUser
          ? { userId: currentUser.id, displayName: currentUser.displayName, avatarUrl: null }
          : null,
        isHiddenBlockedUser: false,
        deliveryState: 'sending',
      });
      return { clientMessageId };
    },
    onSuccess: async (message) => {
      upsertChatMessage(queryClient, conversationId, message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inbox'] }),
        queryClient.invalidateQueries({ queryKey: chatMessageQueryKeys.media(conversationId) }),
      ]);
    },
    onError: (error, input, context) => {
      const clientMessageId = context?.clientMessageId ?? input.clientMessageId;
      if (!clientMessageId) return;
      const cached = chatMessagesFromCache(
        queryClient.getQueryData<ChatMessagePages>(chatMessageQueryKeys.list(conversationId)),
      ).find((message) => message.clientMessageId === clientMessageId);
      if (cached) {
        upsertChatMessage(queryClient, conversationId, {
          ...cached,
          deliveryState: 'failed',
        });
      }
    },
  });
}

export function asChatMessage(
  conversationId: string,
  message: ConversationMessageSummary & { clientMessageId?: string },
): ChatMessage {
  return {
    ...message,
    conversationId,
    clientMessageId: message.clientMessageId,
    deliveryState: 'sent',
  };
}

export function useSendAnnouncementMutation(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string): Promise<ChatMessage> => {
      const response = await messagingApi.sendAnnouncement(conversationId, body.trim());
      return {
        ...response,
        conversationId,
        deliveryState: 'sent',
      };
    },
    onSuccess: async (message) => {
      upsertChatMessage(queryClient, conversationId, message);
      await queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
  });
}
