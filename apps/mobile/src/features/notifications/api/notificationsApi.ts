import type { NotificationCategory, PushPlatform } from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';

export type NotificationFilter = 'all' | 'activities' | 'requests' | 'communities';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  actorName: string | null;
  target: { type: string; id: string } | null;
  deepLinkPath: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsPage {
  items: NotificationItem[];
  unreadCount: number;
  cursor: string | null;
  hasMore: boolean;
}

export const notificationsApi = {
  list: (category: NotificationFilter, cursor?: string | null, signal?: AbortSignal) =>
    apiClient.get<NotificationsPage>('/notifications', {
      query: { category, cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  markRead: (notificationId: string) =>
    apiClient.post<{ readAt: string | null }>(`/notifications/${notificationId}/read`, {}),
  markAllRead: (category: NotificationFilter) =>
    apiClient.post<{ updatedCount: number }>(
      '/notifications/read-all',
      {},
      { query: { category } },
    ),
  registerDeviceToken: (token: string, platform: PushPlatform) =>
    apiClient.post<{ registered: true }>('/notifications/device-tokens', { token, platform }),
  /** Exported for the logout flow in TASK-043. */
  unregisterPushToken: (token: string) =>
    apiClient.delete<{ unregistered: true }>(
      `/notifications/device-tokens/${encodeURIComponent(token)}`,
    ),
};

export const unregisterPushToken = notificationsApi.unregisterPushToken;
