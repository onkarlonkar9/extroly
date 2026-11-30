import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToastStore } from '../../../shared/store/toastStore';
import {
  notificationPreferencesApi,
  type NotificationPreferencePatch,
  type NotificationPreferences,
} from '../api/notificationPreferencesApi';

export const notificationPreferencesKey = ['notifications', 'preferences'] as const;

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: notificationPreferencesKey,
    queryFn: ({ signal }) => notificationPreferencesApi.get(signal),
    staleTime: 60_000,
    meta: { persist: true },
  });
}

export function usePatchNotificationPreferencesMutation() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  return useMutation<
    NotificationPreferences,
    Error,
    NotificationPreferencePatch,
    {
      previous?: NotificationPreferences;
    }
  >({
    mutationFn: notificationPreferencesApi.patch,
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: notificationPreferencesKey });
      const previous = queryClient.getQueryData<NotificationPreferences>(
        notificationPreferencesKey,
      );
      if (previous) {
        queryClient.setQueryData<NotificationPreferences>(notificationPreferencesKey, {
          ...previous,
          ...patch,
        });
      }
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) {
        queryClient.setQueryData(notificationPreferencesKey, context.previous);
      }
      showToast({ message: "Couldn't save notification settings. Try again." });
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(notificationPreferencesKey, preferences);
    },
  });
}
