import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useAuthStore } from '../../features/auth/store/authStore';
import { sanitizeDeepLinkPath } from '../../features/auth/routing';
import { notificationsApi } from '../../features/notifications/api/notificationsApi';
import { usePushPermissionPromptStore } from '../../features/notifications/store/pushPermissionPromptStore';
import { usePushTokenStore } from '../../features/notifications/store/pushTokenStore';
import { notificationQueryKeys } from '../../features/notifications/hooks/useNotifications';
import { homeQueryKeys } from '../../features/home/hooks/useHomeFeed';
import { useToastStore } from '../store/toastStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function pushPlatform(): 'IOS' | 'ANDROID' | null {
  if (Platform.OS === 'ios') return 'IOS';
  if (Platform.OS === 'android') return 'ANDROID';
  return null;
}

function expoProjectId(): string | undefined {
  return Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
}

async function prepareAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Default',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function registerCurrentExpoToken(): Promise<void> {
  const platform = pushPlatform();
  if (!platform) return;
  await prepareAndroidChannel();
  const projectId = expoProjectId();
  if (!projectId) throw new Error('Expo project ID is not configured.');
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  await notificationsApi.registerDeviceToken(token.data, platform);
  usePushTokenStore.getState().setExpoToken(token.data);
}

async function registerRotatedDeviceToken(
  devicePushToken: Notifications.DevicePushToken,
): Promise<void> {
  const platform = pushPlatform();
  const projectId = expoProjectId();
  if (!platform || !projectId) return;
  const expoToken = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
  await notificationsApi.registerDeviceToken(expoToken.data, platform);
  usePushTokenStore.getState().setExpoToken(expoToken.data);
}

export function usePushAndDeepLinks() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const status = useAuthStore((state) => state.status);
  const setPendingDeepLinkPath = useAuthStore((state) => state.setPendingDeepLinkPath);
  const promptVisible = usePushPermissionPromptStore((state) => state.visible);
  const dismissPrompt = usePushPermissionPromptStore((state) => state.dismiss);
  const showToast = useToastStore((state) => state.showToast);
  const [enabling, setEnabling] = useState(false);
  const handledResponseKeys = useRef(new Set<string>());

  const handleNotificationResponse = useCallback(
    async (response: Notifications.NotificationResponse): Promise<void> => {
      const responseKey = `${response.notification.request.identifier}:${response.actionIdentifier}`;
      if (handledResponseKeys.current.has(responseKey)) return;
      handledResponseKeys.current.add(responseKey);
      const data = response.notification.request.content.data as Record<string, unknown>;
      const notificationId = data.notificationId;
      if (typeof notificationId === 'string') {
        void notificationsApi.markRead(notificationId).catch(() => undefined);
      }

      const safePath = sanitizeDeepLinkPath(data.deepLinkPath);
      if (!safePath) {
        showToast({ message: 'This notification is no longer available.' });
        return;
      }

      if (useAuthStore.getState().status === 'authenticated') {
        router.push(safePath as Href);
      } else {
        setPendingDeepLinkPath(safePath);
        router.replace('/(auth)/welcome' as Href);
      }
    },
    [router, setPendingDeepLinkPath, showToast],
  );

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(() => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: notificationQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['activities'] }),
        queryClient.invalidateQueries({ queryKey: ['chat', 'threads'] }),
        queryClient.invalidateQueries({ queryKey: ['inbox'] }),
      ]);
    });
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        void handleNotificationResponse(response);
      },
    );
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: notificationQueryKeys.root }),
          queryClient.invalidateQueries({ queryKey: homeQueryKeys.root }),
        ]);
      }
    });
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) void handleNotificationResponse(response);
      })
      .catch(() => undefined);

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
      appStateSubscription.remove();
    };
  }, [handleNotificationResponse, queryClient]);

  useEffect(() => {
    if (status !== 'authenticated' || Platform.OS === 'web') return undefined;

    let active = true;
    void Notifications.getPermissionsAsync()
      .then((permission) => {
        if (active && permission.granted) {
          void registerCurrentExpoToken().catch(() => undefined);
        }
      })
      .catch(() => undefined);

    const tokenSubscription = Notifications.addPushTokenListener((token) => {
      void registerRotatedDeviceToken(token).catch(() => undefined);
    });

    return () => {
      active = false;
      tokenSubscription.remove();
    };
  }, [status]);

  useEffect(() => {
    if (!promptVisible || Platform.OS === 'web') return;
    void Notifications.getPermissionsAsync()
      .then((permission) => {
        if (permission.granted) {
          dismissPrompt();
          if (status === 'authenticated') {
            void registerCurrentExpoToken().catch(() => undefined);
          }
        }
      })
      .catch(() => undefined);
  }, [dismissPrompt, promptVisible, status]);

  const enablePush = useCallback(async (): Promise<void> => {
    if (Platform.OS === 'web' || enabling) return;
    if (!expoProjectId()) {
      showToast({
        message:
          'Push notifications need an Expo project ID and native credentials. In-app updates still work.',
      });
      dismissPrompt();
      return;
    }
    setEnabling(true);
    try {
      await prepareAndroidChannel();
      const permission = await Notifications.requestPermissionsAsync();
      if (permission.granted) {
        await registerCurrentExpoToken();
        showToast({ message: 'Push notifications are ready.' });
      }
    } catch {
      showToast({ message: 'We couldn’t enable push notifications. In-app updates still work.' });
    } finally {
      dismissPrompt();
      setEnabling(false);
    }
  }, [dismissPrompt, enabling, showToast]);

  return { promptVisible, enabling, enablePush, dismissPrompt };
}
