import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Avatar } from '../../../src/shared/components/Avatar';
import { Button } from '../../../src/shared/components/Button';
import { ConfirmDialog } from '../../../src/shared/components/ConfirmDialog';
import { EmptyState } from '../../../src/shared/components/EmptyState';
import { PillBadge } from '../../../src/shared/components/PillBadge';
import { SkeletonLoader } from '../../../src/shared/components/SkeletonLoader';
import { TopAppHeader } from '../../../src/shared/components/TopAppHeader';
import {
  FeedbackForm,
  type ActivityFeedbackInput,
} from '../../../src/features/activities/components/FeedbackForm';
import { AppIcon } from '../../../src/shared/components/AppIcon';
import {
  useActivityDetailQuery,
  useActivityParticipantsQuery,
  useCompleteActivityMutation,
  useSubmitActivityFeedbackMutation,
} from '../../../src/features/activities/hooks/useActivityDetail';
import { startRepeatActivityDraft } from '../../../src/features/activities/repeatActivityDraft';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import { useNetworkStore } from '../../../src/shared/store/networkStore';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { TOAST_MESSAGES } from '../../../src/shared/constants/toastMessages';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type AttendanceMark = 'ATTENDED' | 'NO_SHOW';

export default function ActivityRecapScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const detailQuery = useActivityDetailQuery(activityId);
  const activity = detailQuery.data;
  const participantsQuery = useActivityParticipantsQuery(activityId, Boolean(activity));
  const ownProfileQuery = useOwnProfileQuery();
  const completeMutation = useCompleteActivityMutation(activityId);
  const feedbackMutation = useSubmitActivityFeedbackMutation(activityId);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const showToast = useToastStore((state) => state.showToast);
  const [attendance, setAttendance] = useState<Record<string, AttendanceMark | undefined>>({});
  const [completeConfirmVisible, setCompleteConfirmVisible] = useState(false);

  const isHost = activity?.viewerStatus === 'HOST';
  const attendees = useMemo(
    () =>
      (participantsQuery.data?.items ?? []).filter(
        (participant) => participant.role !== 'HOST',
      ),
    [participantsQuery.data?.items],
  );
  const started = activity ? new Date(activity.startTime).getTime() <= Date.now() : false;

  const markComplete = async (): Promise<void> => {
    const marks = Object.entries(attendance).flatMap(([userId, status]) =>
      status ? [{ userId, status }] : [],
    );
    try {
      await completeMutation.mutateAsync(marks);
      setCompleteConfirmVisible(false);
      showToast({ message: TOAST_MESSAGES.ACTIVITY_UPDATE_SUCCESS });
    } catch {
      showToast({
        message: 'We couldn’t mark this plan complete. Your attendance selections are still here.',
      });
    }
  };

  const submitFeedback = async (input: ActivityFeedbackInput): Promise<void> => {
    try {
      await feedbackMutation.mutateAsync(input);
      showToast({ message: TOAST_MESSAGES.FEEDBACK_SENT });
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    } catch {
      // Keep the form mounted so its answers stay available for retry.
    }
  };

  const planAgain = (): void => {
    if (!activity) return;
    const userId = ownProfileQuery.data?.id;
    if (!userId) {
      showToast({ message: 'Your profile is still loading. Please try again in a moment.' });
      return;
    }
    if (!startRepeatActivityDraft(activity, userId)) {
      showToast({ message: 'This plan’s schedule could not be copied. Start a new plan instead.' });
      return;
    }
    router.push('/activities/create/step-1');
  };

  if (detailQuery.isPending || !activity || (participantsQuery.isPending && isHost)) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <SkeletonLoader variant="card" count={3} accessibilityLabel="Loading plan recap" />
      </View>
    );
  }

  if (activity.status === 'CANCELLED' || activity.status === 'EXPIRED') {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <TopAppHeader variant="stickyBar" title="Plan recap" onBackPress={() => router.back()} />
        <EmptyState
          title="This plan didn’t complete"
          message="Private feedback is available for completed plans."
          iconName="event"
          carded={false}
        />
      </View>
    );
  }

  const isCompleted = activity.status === 'COMPLETED';
  const canSubmitFeedback = isCompleted && activity.viewerStatus === 'JOINED';
  const privateFeedbackError =
    feedbackMutation.error instanceof Error ? feedbackMutation.error.message : 'Please try again.';

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      testID="screen-SCR-ACT-04"
    >
      <TopAppHeader variant="stickyBar" title="Plan recap" onBackPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.heroCard,
            { backgroundColor: colors.successContainer, borderRadius: radii.xl },
          ]}
        >
          <View
            style={[
              styles.heroIcon,
              { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
            ]}
          >
            <AppIcon name="check_circle" size={30} color={colors.onSuccessContainer} filled />
          </View>
          <Text
            style={[
              getTextStyle('headline-md', fontsLoaded),
              styles.center,
              { color: colors.onSuccessContainer },
            ]}
          >
            {isCompleted ? 'Thanks for making it happen' : 'Close the loop on your plan'}
          </Text>
          <Text
            style={[
              getTextStyle('body-md', fontsLoaded),
              styles.center,
              { color: colors.onSuccessContainer },
            ]}
          >
            {activity.title}
          </Text>
        </View>

        {isHost ? (
          <View style={styles.section}>
            {isCompleted ? (
              <PillBadge label="Plan complete" tone="success" iconName="check_circle" />
            ) : (
              <>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Host attendance
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Optional attendance marks help EXTROLY keep private reliability signals. No public
                  attendance list is created.
                </Text>
                <View style={styles.attendanceList}>
                  {attendees.map((member) => (
                    <View
                      key={member.userId}
                      style={[
                        styles.attendanceRow,
                        {
                          backgroundColor: colors.surfaceContainerLowest,
                          borderColor: colors.outlineVariant,
                          borderRadius: radii.lg,
                        },
                      ]}
                    >
                      <Avatar name={member.displayName} uri={member.avatarUrl} size={44} />
                      <Text
                        style={[
                          getTextStyle('label-md', fontsLoaded),
                          styles.attendanceName,
                          { color: colors.onSurface },
                        ]}
                      >
                        {member.displayName}
                      </Text>
                      <View style={styles.attendanceChoices}>
                        <Button
                          label="Attended"
                          compact
                          variant={
                            attendance[member.userId] === 'ATTENDED' ? 'primary' : 'secondary'
                          }
                          disabled={offline || !started || isCompleted}
                          onPress={() =>
                            setAttendance((current) => ({
                              ...current,
                              [member.userId]: 'ATTENDED',
                            }))
                          }
                        />
                        <Button
                          label="No-show"
                          compact
                          variant={
                            attendance[member.userId] === 'NO_SHOW' ? 'destructive' : 'secondary'
                          }
                          disabled={offline || !started || isCompleted}
                          onPress={() =>
                            setAttendance((current) => ({ ...current, [member.userId]: 'NO_SHOW' }))
                          }
                        />
                      </View>
                    </View>
                  ))}
                </View>
                <View
                  style={[
                    styles.privacyCaption,
                    { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
                  ]}
                >
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    Private trust metric only — never shared publicly.
                  </Text>
                </View>
                {!started ? (
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    You can mark the plan complete after it starts.
                  </Text>
                ) : null}
                <Button
                  label={offline ? 'Connect to mark complete' : 'Mark plan complete'}
                  loading={completeMutation.isPending}
                  disabled={offline || !started || isCompleted}
                  fullWidth
                  onPress={() => setCompleteConfirmVisible(true)}
                />
              </>
            )}
          </View>
        ) : canSubmitFeedback ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
              How did it go?
            </Text>
            <FeedbackForm
              submitting={feedbackMutation.isPending}
              offline={offline}
              errorMessage={feedbackMutation.isError ? privateFeedbackError : null}
              onSubmit={(input) => void submitFeedback(input)}
              onReport={() =>
                router.push({
                  pathname: '/safety/report',
                  params: {
                    targetType: 'ACTIVITY',
                    targetId: activity.id,
                    targetLabel: activity.title,
                    reportedUserId: activity.host.id,
                  },
                } as unknown as Href)
              }
            />
          </View>
        ) : (
          <View style={styles.section}>
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {isCompleted
                ? 'Only confirmed participants can leave private feedback.'
                : 'Feedback opens after the plan is complete.'}
            </Text>
          </View>
        )}

        {isCompleted && (isHost || activity.viewerStatus === 'JOINED') ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Keep this circle going
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              {isHost
                ? 'Start a fresh draft with the same details. Review the date and confirm the public venue before publishing.'
                : 'Start a fresh draft with this plan’s activity and neighborhood. Choose a public venue, then invite the people you met.'}
            </Text>
            <Button
              label={isHost ? 'Host it again' : 'Plan another with this circle'}
              iconName="event"
              fullWidth
              disabled={offline || ownProfileQuery.isLoading}
              onPress={planAgain}
              testID="activity-repeat-circle"
            />
          </View>
        ) : null}

        {isCompleted && attendees.length > 0 && !isHost ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Connect with your circle
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Reconnect with someone you met. Connection requests are private.
            </Text>
            {attendees
              .filter((member) => member.userId !== ownProfileQuery.data?.id)
              .map((member) => (
                <View
                  key={member.userId}
                  style={[
                    styles.connectRow,
                    {
                      backgroundColor: colors.surfaceContainerLowest,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.lg,
                    },
                  ]}
                >
                  <Avatar name={member.displayName} uri={member.avatarUrl} size={44} />
                  <Pressable
                    accessible
                    accessibilityRole="button"
                    accessibilityLabel={`View ${member.displayName} profile`}
                    onPress={() =>
                      router.push({
                        pathname: '/people/[userId]',
                        params: { userId: member.userId, sourceActivityId: activityId },
                      })
                    }
                    style={styles.attendanceName}
                  >
                    <Text
                      style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      {member.displayName}
                    </Text>
                  </Pressable>
                  <Button
                    label="Connect"
                    compact
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/people/[userId]',
                        params: { userId: member.userId, sourceActivityId: activityId },
                      })
                    }
                  />
                </View>
              ))}
          </View>
        ) : null}
      </ScrollView>
      <ConfirmDialog
        visible={completeConfirmVisible}
        title="Mark plan complete?"
        message="This closes the plan and archives its activity chat. Any attendance marks stay private."
        confirmLabel="Mark complete"
        cancelLabel="Go back"
        loading={completeMutation.isPending}
        onCancel={() => setCompleteConfirmVisible(false)}
        onConfirm={() => void markComplete()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, padding: 16, gap: 12 },
  empty: { flex: 1 },
  content: { padding: 16, gap: 22, paddingBottom: 40 },
  heroCard: { alignItems: 'center', padding: 24, gap: 10 },
  heroIcon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  section: { gap: 12 },
  attendanceList: { gap: 9 },
  attendanceRow: {
    minHeight: 64,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  attendanceName: { flex: 1, flexShrink: 1 },
  attendanceChoices: { flexDirection: 'row', gap: 6 },
  privacyCaption: { padding: 11 },
  connectRow: {
    minHeight: 60,
    borderWidth: 1,
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
