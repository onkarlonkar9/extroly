import { apiClient } from '../../../shared/api/client';

export interface NotificationPreferences {
  pushReminders: boolean;
  pushJoinUpdates: boolean;
  pushChatMessages: boolean;
  pushConnections: boolean;
  pushCommunities: boolean;
  emailCancellationsAlerts: boolean;
  quietHoursEnabled: boolean;
  quietStartIst: string;
  quietEndIst: string;
  updatedAt: string;
}

export type NotificationPreferencePatch = Partial<
  Pick<
    NotificationPreferences,
    | 'pushReminders'
    | 'pushJoinUpdates'
    | 'pushChatMessages'
    | 'pushConnections'
    | 'pushCommunities'
    | 'emailCancellationsAlerts'
    | 'quietHoursEnabled'
  >
>;

export const notificationPreferencesApi = {
  get: (signal?: AbortSignal) =>
    apiClient.get<NotificationPreferences>('/notifications/preferences', { signal }),
  patch: (input: NotificationPreferencePatch) =>
    apiClient.patch<NotificationPreferences>('/notifications/preferences', input),
};
