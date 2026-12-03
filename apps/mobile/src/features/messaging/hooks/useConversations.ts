import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { messagingApi, type ConversationSummary } from '../api/messagingApi';

export const conversationQueryKeys = {
  root: ['inbox'] as const,
  list: (query: string) => ['inbox', 'conversations', query] as const,
};

export function useConversationsQuery(query: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: conversationQueryKeys.list(query),
    queryFn: ({ pageParam, signal }) => messagingApi.conversations(query, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    enabled,
    staleTime: 15_000,
    meta: { persist: true },
  });
}

export function sumUnreadConversations(
  pages: readonly { items: readonly ConversationSummary[] }[] | undefined,
): number {
  const byId = new Map<string, number>();
  for (const page of pages ?? []) {
    for (const conversation of page.items) {
      byId.set(conversation.conversationId, conversation.unreadCount);
    }
  }
  return [...byId.values()].reduce((total, count) => total + count, 0);
}

export function useCreateDirectConversationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) => messagingApi.createDirect(targetUserId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: conversationQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['chat'] }),
      ]);
    },
  });
}
