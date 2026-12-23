import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { usePendingSafetyCheckInQuery } from '../../../src/features/safety/hooks/useSafetyQueries';
import {
  useConfirmSafetyCheckInMutation,
  useCreateSafetyCheckInMutation,
} from '../../../src/features/safety/hooks/useSafetyMutations';
import { TopAppHeader } from '../../../src/shared/components';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

const CHECK_IN_INTERVAL_MS = 1000;
const DEFAULT_DEADLINE_MINUTES = 30;

export default function SafetyCheckInScreen(): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');

  const { colors, fontsLoaded } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const pendingQuery = usePendingSafetyCheckInQuery(activityId, true);
  const createMutation = useCreateSafetyCheckInMutation();
  const confirmMutation = useConfirmSafetyCheckInMutation();

  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [isOptInVisible, setIsOptInVisible] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const checkIn = pendingQuery.data;

  useEffect(() => {
    if (checkIn?.deadlineAt) {
      const deadline = new Date(checkIn.deadlineAt).getTime();
      const interval = setInterval(() => {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((deadline - now) / 1000));
        setSecondsRemaining(remaining);
        if (remaining === 0) {
          clearInterval(interval);
        }
      }, CHECK_IN_INTERVAL_MS);
      return () => clearInterval(interval);
    }
    setSecondsRemaining(null);
  }, [checkIn?.deadlineAt]);

  const handleCreateCheckIn = async (): Promise<void> => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      await createMutation.mutateAsync({
        activityId,
        deadlineMinutes: DEFAULT_DEADLINE_MINUTES,
      });
      setIsOptInVisible(false);
      queryClient.invalidateQueries({
        queryKey: ['safety', 'check-ins', activityId],
      });
      showToast({ message: 'Safety check-in enabled. Confirm by the deadline.' });
    } catch {
      showToast({ message: 'Could not enable safety check-in. Please try again.' });
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmCheckIn = async (): Promise<void> => {
    if (!checkIn?.id) return;
    try {
      await confirmMutation.mutateAsync(checkIn.id);
      showToast({ message: 'You checked in safely.' });
      router.replace('/(tabs)/explore' as Href);
    } catch {
      showToast({ message: 'Could not confirm check-in. Please try again.' });
    }
  };

  const minutes = secondsRemaining !== null ? Math.floor(secondsRemaining / 60) : 0;
  const seconds = secondsRemaining !== null ? secondsRemaining % 60 : 0;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      testID="screen-safety-checkin"
    >
      <TopAppHeader
        variant="stickyBar"
        title={checkIn ? 'Safety Check-in' : 'Enable Safety Check-in'}
        onBackPress={() => router.back()}
      />

      <View style={styles.content}>
        {!checkIn && isOptInVisible ? (
          <View style={[styles.optInCard, { backgroundColor: colors.surfaceContainerLowest }]}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Enable safety check-in?
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              We’ll remind you to confirm you’re safe before the activity deadline.
              If you don’t check in, your emergency contact will be notified.
            </Text>
            <View style={styles.optInActions}>
              <Pressable
                style={[styles.optInButton, { backgroundColor: colors.primaryContainer }]}
                onPress={handleCreateCheckIn}
              >
                <Text
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    { color: colors.primary, fontWeight: '600' },
                  ]}
                >
                  Enable
                </Text>
              </Pressable>
            </View>
          </View>
        ) : checkIn && checkIn.status === 'PENDING' ? (
          <View style={[styles.timerCard, { borderColor: colors.primaryContainer, backgroundColor: colors.surfaceContainerLowest }]}>
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Confirm you’re safe before the deadline
            </Text>
            <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
              {minutes}:{String(seconds).padStart(2, '0')}
            </Text>
            <View
              style={[
                styles.timerProgress,
                { backgroundColor: colors.surfaceContainerLow },
              ]}
            >
              <View
                style={[
                  styles.timerProgressFill,
                  {
                    backgroundColor:
                      secondsRemaining !== null && secondsRemaining < 300
                        ? colors.error
                        : colors.primary,
                  },
                ]}
              />
            </View>
            <View style={styles.timerActions}>
              <Pressable
                style={[styles.confirmButton, { backgroundColor: colors.primary }]}
                onPress={handleConfirmCheckIn}
              >
                <Text
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    { color: colors.onPrimary, fontWeight: '600' },
                  ]}
                >
                  I’m Safe
                </Text>
              </Pressable>
            </View>
          </View>
        ) : checkIn && checkIn.status === 'CHECKED_IN' ? (
          <View style={[styles.successCard, { backgroundColor: colors.successContainer }]}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Checked In Safely
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Thanks for confirming. Enjoy your meetup.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              No active safety check-in for this activity.
            </Text>
            <View style={styles.emptyActions}>
              <Pressable
                style={[styles.enableButton, { backgroundColor: colors.primaryContainer }]}
                onPress={() => setIsOptInVisible(true)}
              >
                <Text
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    { color: colors.primary, fontWeight: '600' },
                  ]}
                >
                  Enable Check-in
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  optInCard: {
    padding: 20,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
  },
  optInActions: { marginTop: 16, gap: 12 },
  optInButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  timerCard: {
    padding: 20,
    borderWidth: 2,
    borderRadius: 16,
    alignItems: 'center',
  },
  timerProgress: { width: '100%', height: 6, borderRadius: 3, marginTop: 12 },
  timerProgressFill: { height: 6, borderRadius: 3 },
  timerActions: { marginTop: 16 },
  confirmButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  successCard: {
    padding: 24,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
  },
  emptyState: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  emptyActions: { marginTop: 16 },
  enableButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
});
