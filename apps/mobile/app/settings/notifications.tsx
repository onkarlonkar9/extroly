import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import {
  SettingsGroup,
  SettingsInfoCard,
  SettingsSwitchRow,
} from '../../src/features/settings/components/SettingsPrimitives';
import {
  useNotificationPreferencesQuery,
  usePatchNotificationPreferencesMutation,
} from '../../src/features/notifications/hooks/useNotificationPreferences';
import type { NotificationPreferencePatch } from '../../src/features/notifications/api/notificationPreferencesApi';
import {
  Button,
  OfflineStatusBanner,
  SkeletonLoader,
  StateWrapper,
  TopAppHeader,
} from '../../src/shared/components';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const PREFERENCE_ROWS: Array<{
  key: keyof NotificationPreferencePatch;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'pushReminders',
    title: 'Activity reminders',
    subtitle: 'Get 24-hour and 2-hour plan reminders',
  },
  {
    key: 'pushJoinUpdates',
    title: 'Join requests & approvals',
    subtitle: 'Know when someone requests or confirms a spot',
  },
  {
    key: 'pushChatMessages',
    title: 'Chat messages',
    subtitle: 'Updates from your activity conversations',
  },
  {
    key: 'pushConnections',
    title: 'Connection requests',
    subtitle: 'Requests from people you have shared plans with',
  },
  {
    key: 'pushCommunities',
    title: 'Joined community plans',
    subtitle: 'New plans from communities you joined',
  },
];

export default function NotificationSettingsScreen(): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const query = useNotificationPreferencesQuery();
  const update = usePatchNotificationPreferencesMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const showToast = useToastStore((state) => state.showToast);
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshPermission = () => {
      if (Platform.OS === 'web') {
        setPushEnabled(false);
        return;
      }
      void Notifications.getPermissionsAsync()
        .then((permission) => {
          if (active) setPushEnabled(permission.granted);
        })
        .catch(() => {
          if (active) setPushEnabled(false);
        });
    };
    refreshPermission();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPermission();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const setPreference = (key: keyof NotificationPreferencePatch, value: boolean) => {
    if (isOffline) {
      showToast({ message: 'Connect to the internet to update notification settings.' });
      return;
    }
    update.mutate({ [key]: value });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-SET-02">
      <TopAppHeader variant="stickyBar" title="Notifications" onBackPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <OfflineStatusBanner
          visible={isOffline}
          message="Offline — notification changes are unavailable"
        />

        {!pushEnabled ? (
          <View style={styles.permissionCard}>
            <SettingsInfoCard
              icon="notifications_off"
              title="Push notifications are off"
              message="Enable notifications in your phone settings to receive these updates on time. In-app notifications still work."
            />
            <Button
              label="Enable in Settings"
              variant="secondary"
              compact
              onPress={() => {
                void Linking.openSettings().catch(() =>
                  showToast({ message: 'Open your device settings to enable notifications.' }),
                );
              }}
            />
          </View>
        ) : null}

        {query.isPending && !query.data ? (
          <SkeletonLoader
            variant="listRow"
            count={6}
            accessibilityLabel="Loading notification settings"
          />
        ) : query.isError && !query.data ? (
          <StateWrapper
            isLoading={false}
            isError
            errorTitle="Notification settings didn’t load"
            errorMessage="Check your connection and try again."
            onRetry={() => void query.refetch()}
          >
            <View />
          </StateWrapper>
        ) : query.data ? (
          <>
            <SettingsGroup label="PUSH NOTIFICATIONS">
              {PREFERENCE_ROWS.map((row, index) => (
                <React.Fragment key={row.key}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
                  ) : null}
                  <SettingsSwitchRow
                    title={row.title}
                    subtitle={row.subtitle}
                    value={Boolean(query.data[row.key as keyof typeof query.data])}
                    onValueChange={(value) => setPreference(row.key, value)}
                    disabled={isOffline || update.isPending}
                    testID={`notification-preference-${row.key}`}
                  />
                </React.Fragment>
              ))}
              <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
              <SettingsSwitchRow
                title="Quiet Hours (11 PM – 7 AM)"
                subtitle="Mute non-urgent push notifications overnight"
                value={query.data.quietHoursEnabled}
                onValueChange={(value) => setPreference('quietHoursEnabled', value)}
                disabled={isOffline || update.isPending}
                testID="notification-preference-quiet-hours"
              />
            </SettingsGroup>

            <SettingsGroup label="EMAIL ALERTS">
              <SettingsSwitchRow
                title="Important cancellation alerts"
                subtitle="Email updates when a plan you joined is cancelled"
                value={query.data.emailCancellationsAlerts}
                onValueChange={(value) => setPreference('emailCancellationsAlerts', value)}
                disabled={isOffline || update.isPending}
                testID="notification-preference-email-cancellations"
              />
            </SettingsGroup>
            {query.isError ? (
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Couldn’t refresh preferences. Showing your last saved settings.
              </Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6FAFE' },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  permissionCard: { gap: 10, alignItems: 'flex-start' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 14 },
});
