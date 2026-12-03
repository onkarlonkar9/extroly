import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  useActiveSessionsQuery,
  useRevokeSessionMutation,
} from '../../src/features/auth/hooks/useAuthMutations';
import {
  AppIcon,
  Button,
  ConfirmDialog,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function formatSessionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Active recently';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function platformIcon(platform: string) {
  switch (platform) {
    case 'IOS':
    case 'ANDROID':
      return 'smartphone' as const;
    case 'WEB_ADMIN':
      return 'laptop_mac' as const;
    default:
      return 'smartphone' as const;
  }
}

export default function ActiveSessionsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const sessionsQuery = useActiveSessionsQuery(true);
  const revokeMutation = useRevokeSessionMutation();
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);

  const sessions = sessionsQuery.data ?? [];

  const confirmRevoke = async () => {
    if (!revokeTargetId) return;
    try {
      await revokeMutation.mutateAsync(revokeTargetId);
      setRevokeTargetId(null);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      showToast({ message: 'Device session signed out.' });
    } catch {
      showToast({ message: 'Could not revoke session right now.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-active-sessions">
      <TopAppHeader
        variant="stickyBar"
        title="Active Sessions"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Review devices currently signed in to your EXTROLY account and revoke unrecognized sessions.
        </Text>

        {sessionsQuery.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : sessionsQuery.isError ? (
          <EmptyState
            title="Sessions unavailable"
            message="Active devices are synced when connected to the server."
            iconName="smartphone"
            primaryActionLabel="Retry"
            onPrimaryAction={() => void sessionsQuery.refetch()}
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="Only this device is active"
            message="When you sign in on other devices, they’ll show up here."
            iconName="verified_user"
          />
        ) : (
          <View style={styles.list}>
            {sessions.map((session) => (
              <View
                key={session.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: session.isCurrent ? colors.primaryContainer : colors.outlineVariant,
                    borderRadius: radii.xl,
                  },
                ]}
              >
                <View style={styles.rowHeader}>
                  <View style={[styles.iconWell, { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg }]}>
                    <AppIcon name={platformIcon(session.platform)} size={20} color={colors.primary} />
                  </View>
                  <View style={styles.meta}>
                    <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                      {session.deviceName || 'EXTROLY session'}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {session.platform} · Last active {formatSessionTime(session.lastActiveAt)}
                    </Text>
                  </View>
                  {session.isCurrent ? (
                    <PillBadge label="Current" tone="success" />
                  ) : (
                    <Button
                      label="Revoke"
                      variant="tertiary"
                      compact
                      onPress={() => setRevokeTargetId(session.id)}
                      testID={`revoke-session-${session.id}`}
                    />
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(revokeTargetId)}
        title="Revoke device session?"
        message="This device will be signed out immediately and will need to sign in again."
        confirmLabel="Revoke session"
        destructive
        loading={revokeMutation.isPending}
        onCancel={() => setRevokeTargetId(null)}
        onConfirm={() => void confirmRevoke()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  list: { gap: 12 },
  card: { padding: 16, borderWidth: 1 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWell: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, minWidth: 0, gap: 2 },
});
