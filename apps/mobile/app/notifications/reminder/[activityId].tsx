import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useActivityDetailQuery,
  useLeaveActivityMutation,
} from '../../../src/features/activities/hooks/useActivityDetail';
import { ConfirmDialog } from '../../../src/shared/components/ConfirmDialog';
import { EmptyState } from '../../../src/shared/components/EmptyState';
import { IconButton } from '../../../src/shared/components/IconButton';
import { SkeletonLoader } from '../../../src/shared/components/SkeletonLoader';
import { Button } from '../../../src/shared/components/Button';
import { isApiClientError } from '../../../src/shared/api/types';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';
import { AppIcon } from '../../../src/shared/components/AppIcon';

function unavailable(error: unknown): boolean {
  return (
    isApiClientError(error) &&
    (error.status === 403 ||
      error.status === 404 ||
      error.code === 'NOT_FOUND' ||
      error.code === 'ACTIVITY_UNAVAILABLE')
  );
}

function scheduleLabel(start: string, end: string): string {
  const startAt = new Date(start);
  const date = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(startAt);
  const formatTime = (value: Date) =>
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(value);
  return `${date} · ${formatTime(startAt)}–${formatTime(new Date(end))} IST`;
}

export default function ActivityReminderScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const { activityId: rawActivityId } = useLocalSearchParams<{ activityId?: string | string[] }>();
  const activityId = Array.isArray(rawActivityId)
    ? (rawActivityId[0] ?? '')
    : (rawActivityId ?? '');
  const query = useActivityDetailQuery(activityId);
  const leaveMutation = useLeaveActivityMutation(activityId);
  const showToast = useToastStore((state) => state.showToast);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const activity = query.data;
  const confirmed = activity?.viewerStatus === 'JOINED' || activity?.viewerStatus === 'HOST';
  const isCancelled = activity?.status === 'CANCELLED';
  const startsInLabel = useMemo(() => {
    if (!activity) return '';
    const hours = Math.ceil((new Date(activity.startTime).getTime() - Date.now()) / 3_600_000);
    if (hours <= 0) return 'Starting soon';
    if (hours >= 24) return `Starts in ${Math.ceil(hours / 24)} days`;
    return `Starts in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }, [activity]);
  const isWithinTwoHours = activity
    ? new Date(activity.startTime).getTime() - Date.now() < 2 * 60 * 60 * 1000
    : false;

  useEffect(() => {
    if (query.isError && unavailable(query.error)) {
      showToast({ message: 'This plan is no longer available.' });
    }
  }, [query.error, query.isError, showToast]);

  const openActivity = () =>
    activity && router.push({ pathname: '/activities/[id]', params: { id: activity.id } });
  const openDirections = () => {
    if (!activity || !confirmed || isCancelled) return;
    router.push({ pathname: '/activities/[id]/directions', params: { id: activity.id } });
  };
  const openChat = () => {
    if (!activity?.conversationId || !confirmed || isCancelled) return;
    router.push({ pathname: '/chat/[threadId]', params: { threadId: activity.conversationId } });
  };
  const leavePlan = async () => {
    try {
      await leaveMutation.mutateAsync();
      await query.refetch();
      setLeaveVisible(false);
      showToast({ message: 'You left this plan.' });
      router.replace('/notifications' as Href);
    } catch {
      showToast({ message: 'We couldn’t free your spot. Please try again.' });
    }
  };

  if (query.isPending && !activity) {
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: colors.surfaceContainerLowest, paddingTop: insets.top + 12 },
        ]}
      >
        <SkeletonLoader variant="card" count={4} accessibilityLabel="Loading reminder" />
      </View>
    );
  }

  if (!activity) {
    const isUnavailable = unavailable(query.error);
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: colors.surfaceContainerLowest, paddingTop: insets.top + 12 },
        ]}
      >
        <EmptyState
          title={isUnavailable ? 'This plan is no longer available' : 'Couldn’t load this reminder'}
          message={
            isUnavailable
              ? 'The host may have cancelled or removed this plan.'
              : 'Check your connection and try again.'
          }
          iconName={isUnavailable ? 'event' : 'wifi_off'}
          primaryActionLabel={isUnavailable ? 'Back to notifications' : 'Try again'}
          onPrimaryAction={
            isUnavailable
              ? () => router.replace('/notifications' as Href)
              : () => void query.refetch()
          }
          carded={false}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <IconButton
          iconName="arrow_back"
          accessibilityLabel="Back to notifications"
          surface="neutral"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/notifications' as Href)
          }
        />
        <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
          Upcoming reminder
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.countdown,
            { backgroundColor: colors.secondaryContainer, borderRadius: radii.xl },
          ]}
        >
          <AppIcon name="schedule" size={22} color={colors.onSecondaryContainer} />
          <View style={styles.countdownCopy}>
            <Text
              style={[
                getTextStyle('headline-md', fontsLoaded),
                { color: colors.onSecondaryContainer },
              ]}
            >
              {isCancelled ? 'Plan cancelled' : startsInLabel}
            </Text>
            {!isCancelled ? (
              <Text
                style={[
                  getTextStyle('body-md', fontsLoaded),
                  { color: colors.onSecondaryContainer },
                ]}
              >
                {scheduleLabel(activity.startTime, activity.endTime)}
              </Text>
            ) : null}
          </View>
        </View>

        {isCancelled ? (
          <View
            style={[
              styles.cancelledBanner,
              { backgroundColor: colors.errorContainer, borderRadius: radii.lg },
            ]}
          >
            <AppIcon name="warning" size={20} color={colors.onErrorContainer} />
            <Text
              style={[
                getTextStyle('body-md', fontsLoaded),
                styles.flex,
                { color: colors.onErrorContainer },
              ]}
            >
              The host cancelled this plan. Meetup details and chat actions are unavailable.
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
            {activity.title}
          </Text>
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            <View style={styles.summaryRow}>
              <AppIcon name="location_on" size={20} color={colors.primary} />
              <View style={styles.flex}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {activity.venueName}
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {activity.neighborhood.name} · {activity.venueAddress}
                </Text>
              </View>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
            <View style={styles.summaryRow}>
              <AppIcon
                name={confirmed && !isCancelled ? 'location_on' : 'lock'}
                size={20}
                color={colors.primary}
              />
              <View style={styles.flex}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Exact meetup point
                </Text>
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {isCancelled
                    ? 'Unavailable for cancelled plans.'
                    : confirmed
                      ? activity.meetingPointInstructions ||
                        'The host has not added gate instructions yet.'
                      : 'The exact gate unlocks after your spot is confirmed.'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {!isCancelled ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Before you head out
            </Text>
            {[
              'Check your route and travel time.',
              'Keep the host updated if you’re running late.',
              'Meet at the shared venue; keep personal addresses private.',
            ].map((tip) => (
              <View key={tip} style={styles.tipRow}>
                <AppIcon name="check_circle" size={18} color={colors.secondary} />
                <Text
                  style={[
                    getTextStyle('body-md', fontsLoaded),
                    styles.flex,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {tip}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.actions}>
          {!isCancelled ? (
            <>
              <Button
                label="Get directions"
                iconName="directions"
                disabled={!confirmed || !activity.meetingPointInstructions}
                onPress={openDirections}
                fullWidth
              />
              <Button
                label="Open Activity Chat"
                iconName="chat_bubble"
                variant="secondary"
                disabled={!confirmed || !activity.conversationId}
                onPress={openChat}
                fullWidth
              />
            </>
          ) : null}
          <Button label="View plan details" variant="tertiary" onPress={openActivity} fullWidth />
          {confirmed && !isCancelled ? (
            <Button
              label="Leave early"
              variant="tertiary"
              disabled={leaveMutation.isPending}
              onPress={() => setLeaveVisible(true)}
              fullWidth
              style={{ minHeight: 48 }}
            />
          ) : null}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={leaveVisible}
        title="Leave this plan?"
        message={
          isWithinTwoHours
            ? 'Leaving less than two hours before the start may affect your reliability record and will free your spot for someone else.'
            : 'Your spot will be freed for someone else. You can’t undo this action.'
        }
        confirmLabel="Leave plan"
        destructive
        loading={leaveMutation.isPending}
        onCancel={() => setLeaveVisible(false)}
        onConfirm={() => void leavePlan()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', padding: 20, gap: 14 },
  header: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  content: { padding: 16, gap: 22 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, minHeight: 88 },
  countdownCopy: { flex: 1, gap: 4 },
  cancelledBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 },
  flex: { flex: 1, minWidth: 0 },
  section: { gap: 12 },
  summaryCard: { padding: 16, borderWidth: 1, gap: 14 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 32 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actions: { gap: 10 },
});
