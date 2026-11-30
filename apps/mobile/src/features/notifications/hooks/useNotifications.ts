import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { homeQueryKeys } from '../../home/hooks/useHomeFeed';
import { notificationsApi, type NotificationFilter } from '../api/notificationsApi';

export const notificationQueryKeys = {
  root: ['notifications'] as const,
  list: (category: NotificationFilter) => ['notifications', 'list', category] as const,
};

function invalidateNotificationSurfaces(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: notificationQueryKeys.root }),
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.root }),
  ]);
}

export function useNotificationsQuery(category: NotificationFilter) {
  return useInfiniteQuery({
    queryKey: notificationQueryKeys.list(category),
    queryFn: ({ pageParam, signal }) => notificationsApi.list(category, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 20_000,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => invalidateNotificationSurfaces(queryClient),
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => invalidateNotificationSurfaces(queryClient),
  });
}
