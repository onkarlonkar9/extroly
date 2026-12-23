import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { type ActivityDetail } from '../../../src/features/activities/api/activitiesApi';
import { startRepeatActivityDraft } from '../../../src/features/activities/repeatActivityDraft';
import type { ActivitySummary } from '../../../src/shared/models/activity';
import { useToggleSaveMutation } from '../../../src/features/discovery/hooks/useToggleSaveMutation';
import { MeetupGateCard } from '../../../src/features/activities/components/MeetupGateCard';
import { ActivityInvitesSheet } from '../../../src/features/activities/components/ActivityInvitesSheet';
import { RequestJoinSheet } from '../../../src/features/activities/components/RequestJoinSheet';
import { SafetyChecklistSheet } from '../../../src/features/activities/components/SafetyChecklistSheet';
import { SwipeToJoinButton } from '../../../src/features/activities/components/SwipeToJoinButton';
import { useRespondActivityInvitationMutation } from '../../../src/features/activities/hooks/useActivityInvitations';
import { useCreateInviteMutation } from '../../../src/features/social/hooks/usePhase23';
import {
  activityQueryKeys,
  useActivityDetailQuery,
  useActivityParticipantsQuery,
  useConnectionSuggestionsQuery,
  useJoinActivityMutation,
  useJoinWaitlistMutation,
  useLeaveActivityMutation,
  useLeaveWaitlistMutation,
  useSubmitActivityFeedbackMutation,
  useWithdrawActivityRequestMutation,
} from '../../../src/features/activities/hooks/useActivityDetail';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import { useCreateDirectConversationMutation } from '../../../src/features/messaging/hooks/useConversations';
import { useCreateSafetyReportMutation } from '../../../src/features/safety/hooks/useSafetyMutations';
import { ReportReasonBottomSheet } from '../../../src/features/safety/components';
import {
  Avatar,
  AvatarStack,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PillBadge,
  SkeletonLoader,
} from '../../../src/shared/components';
import { AppIcon } from '../../../src/shared/components/AppIcon';
import { EditorialIllustration } from '../../../src/shared/components/EditorialIllustration';
import { BottomSheet } from '../../../src/shared/components/BottomSheet';
import { resolveCategoryCoverIllustration } from '../../../src/shared/assets/illustrations';
import { isApiClientError } from '../../../src/shared/api/types';
import { joinErrorMessage } from '../../../src/features/activities/activityJoinErrors';
import { createActivityShareMessage } from '../../../src/features/activities/activitySharing';
import { buildGoogleCalendarUrl } from '../../../src/shared/utils/calendarExport';
import { useNetworkStore } from '../../../src/shared/store/networkStore';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { TOAST_MESSAGES } from '../../../src/shared/constants/toastMessages';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type FeedbackAnswer = 'YES' | 'HOST_NO_SHOW' | 'CANCELLED_LATE';
type InfoSheet = 'guide' | 'emergency' | null;

function formatSchedule(start: string, end: string): { date: string; time: string } {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const date = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(startDate);
  const timeFormatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  return { date, time: `${timeFormatter.format(startDate)} – ${timeFormatter.format(endDate)}` };
}

function isUnavailableError(error: unknown): boolean {
  return (
    isApiClientError(error) &&
    (error.status === 403 ||
      error.status === 404 ||
      error.code === 'ACTIVITY_UNAVAILABLE' ||
      error.code === 'PRIVATE_ACTIVITY_ACCESS_DENIED' ||
      error.code === 'NOT_FOUND')
  );
}

function isPrivateAccessDeniedError(error: unknown): boolean {
  return isApiClientError(error) && error.code === 'PRIVATE_ACTIVITY_ACCESS_DENIED';
}

function StatusBanner({
  label,
  tone,
}: {
  label: string;
  tone: 'success' | 'warning' | 'error';
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const backgroundColor =
    tone === 'success'
      ? colors.successContainer
      : tone === 'error'
        ? colors.errorContainer
        : colors.warningContainer;
  const textColor =
    tone === 'success'
      ? colors.onSuccessContainer
      : tone === 'error'
        ? colors.onErrorContainer
        : colors.onWarningContainer;
  const icon = tone === 'success' ? 'check_circle' : tone === 'error' ? 'warning' : 'event';

  return (
    <View style={[styles.statusBanner, { backgroundColor, borderRadius: radii.lg }]}>
      <AppIcon name={icon} size={18} color={textColor} />
      <Text style={[getTextStyle('label-md', fontsLoaded), styles.flexText, { color: textColor }]}>
        {label}
      </Text>
    </View>
  );
}

function SectionTitle({ children }: { children: string }): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
      {children}
    </Text>
  );
}

function ActivityDetailContent({ activity }: { activity: ActivityDetail }): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const queryClient = useQueryClient();
  const offline = useNetworkStore((state) => state.isConnected === false);
  const ownProfileQuery = useOwnProfileQuery();
  const participantsQuery = useActivityParticipantsQuery(activity.id, true);
  const connectionSuggestionsQuery = useConnectionSuggestionsQuery(
    activity.id,
    activity.viewerStatus === 'JOINED' || activity.viewerStatus === 'HOST',
  );
  const joinMutation = useJoinActivityMutation(activity.id);
  const withdrawMutation = useWithdrawActivityRequestMutation(activity.id);
  const leaveMutation = useLeaveActivityMutation(activity.id);
  const joinWaitlistMutation = useJoinWaitlistMutation(activity.id);
  const leaveWaitlistMutation = useLeaveWaitlistMutation(activity.id);
  const feedbackMutation = useSubmitActivityFeedbackMutation(activity.id);
  const savedMutation = useToggleSaveMutation();
  const createReportMutation = useCreateSafetyReportMutation();
  const showToast = useToastStore((state) => state.showToast);
  const savedActivity = useMemo<ActivitySummary>(
    () => ({
      ...activity,
      neighborhood: { id: activity.neighborhood.id, name: activity.neighborhood.name },
      roundedDistanceKm: null,
      sharedInterestMatches: 0,
      recommendationScore: 0,
    }),
    [activity],
  );

  const [safetyVisible, setSafetyVisible] = useState(false);
  const [requestVisible, setRequestVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [reportSheetVisible, setReportSheetVisible] = useState(false);
  const [infoSheet, setInfoSheet] = useState<InfoSheet>(null);
  const [fullRaceVisible, setFullRaceVisible] = useState(false);
  const [joinSuccessVisible, setJoinSuccessVisible] = useState(false);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackAnswer, setFeedbackAnswer] = useState<FeedbackAnswer | null>(null);
  const [invitesVisible, setInvitesVisible] = useState(false);
  const directConversation = useCreateDirectConversationMutation();
  const respondInviteMutation = useRespondActivityInvitationMutation();
  const createActivityShareInvite = useCreateInviteMutation();

  const messageHost = async () => {
    if (isHost) return;
    try {
      const conversation = await directConversation.mutateAsync(activity.host.id);
      router.push({
        pathname: '/chat/[threadId]',
        params: { threadId: conversation.conversationId },
      });
    } catch {
      showToast({
        message: 'Connect with the host or join the plan to start a direct chat.',
      });
    }
  };

  const isHost = activity.viewerStatus === 'HOST';
  const isConfirmed = activity.viewerStatus === 'HOST' || activity.viewerStatus === 'JOINED';
  const isWaitlisted = activity.viewerJoinStatus === 'WAITLISTED';
  const isTerminal = ['COMPLETED', 'EXPIRED'].includes(activity.status);
  const schedule = useMemo(
    () => formatSchedule(activity.startTime, activity.endTime),
    [activity.endTime, activity.startTime],
  );
  const confirmedMembers = participantsQuery.data?.items ?? [];
  const coverIllustration = resolveCategoryCoverIllustration(activity.category.slug);
  const hasRemoteCover = /^https?:\/\//i.test(activity.coverUrl);
  const loadingMutation =
    joinMutation.isPending ||
    withdrawMutation.isPending ||
    leaveMutation.isPending ||
    joinWaitlistMutation.isPending ||
    leaveWaitlistMutation.isPending;
  const lifetimeJoins = ownProfileQuery.data?.stats.lifetimeJoinsCount;

  const navigateToExplore = (): void => router.push('/(tabs)/explore');

  const openJoinFlow = (): void => {
    if (offline) return;
    if (activity.joinRule === 'APPROVAL_REQUIRED') {
      setRequestVisible(true);
      return;
    }
    if ((lifetimeJoins ?? 0) < 3) {
      setSafetyVisible(true);
      return;
    }
    void confirmJoin();
  };

  const confirmJoin = async (introNote?: string): Promise<void> => {
    setSafetyVisible(false);
    setRequestVisible(false);
    try {
      const result = await joinMutation.mutateAsync(introNote ? { introNote } : {});
      if (result.outcome === 'JOINED') {
        setJoinSuccessVisible(true);
      } else {
        showToast({
          message: 'Your request is with the host. We’ll let you know when it’s reviewed.',
        });
      }
    } catch (error) {
      if (isApiClientError(error) && error.code === 'ACTIVITY_FULL') {
        setFullRaceVisible(true);
        await queryClient.invalidateQueries({ queryKey: activityQueryKeys.detail(activity.id) });
        return;
      }
      showToast({ message: joinErrorMessage(error) });
    }
  };

  const confirmLeave = async (): Promise<void> => {
    try {
      await leaveMutation.mutateAsync();
      setLeaveVisible(false);
      showToast({ message: TOAST_MESSAGES.ACTIVITY_LEFT });
    } catch {
      showToast({ message: 'We couldn’t free your spot. Please try again.' });
    }
  };

  const confirmWithdraw = async (): Promise<void> => {
    try {
      await withdrawMutation.mutateAsync();
      setWithdrawVisible(false);
      showToast({ message: 'Your request has been withdrawn.' });
    } catch {
      showToast({ message: 'We couldn’t withdraw your request. Please try again.' });
    }
  };

  const handleJoinWaitlist = async (): Promise<void> => {
    if (offline) return;
    try {
      const res = await joinWaitlistMutation.mutateAsync();
      setFullRaceVisible(false);
      showToast({
        message: `You’re #${res.waitlistPosition} on the waitlist. We’ll notify you if a spot opens.`,
      });
    } catch (error) {
      showToast({ message: joinErrorMessage(error) });
    }
  };

  const handleLeaveWaitlist = async (): Promise<void> => {
    if (offline) return;
    try {
      await leaveWaitlistMutation.mutateAsync();
      showToast({ message: 'Removed you from the waitlist.' });
    } catch {
      showToast({ message: 'Could not share this plan right now.' });
    }
  };

  const addToCalendar = async (): Promise<void> => {
    try {
      const url = buildGoogleCalendarUrl({
        title: activity.title,
        description: activity.description,
        location: activity.venueName,
        startTime: activity.startTime,
        endTime: activity.endTime,
      });
      await Linking.openURL(url);
    } catch {
      showToast({ message: 'Could not open calendar.' });
    }
  };

  const hostActivityAgain = (): void => {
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

  const openDirections = (): void => {
    if (!isConfirmed || !activity.meetingPointInstructions) return;
    router.push({ pathname: '/activities/[id]/directions', params: { id: activity.id } });
  };

  const openChat = (): void => {
    if (!isConfirmed || !activity.conversationId) return;
    router.push({ pathname: '/chat/[threadId]', params: { threadId: activity.conversationId } });
  };

  const shareActivity = async (): Promise<void> => {
    try {
      const invite = await createActivityShareInvite.mutateAsync({
        inviteType: 'ACTIVITY_INVITE',
        targetActivityId: activity.id,
        maxUses: 25,
      });
      await Share.share({
        title: activity.title,
        message: createActivityShareMessage(
          activity.id,
          activity.title,
          activity.neighborhood.name,
          invite.shareUrl,
        ),
      });
    } catch {
      showToast({ message: 'Could not create an activity invite. Please try again.' });
    }
  };

  const handleSubmitReport = async (
    reason: Parameters<typeof createReportMutation.mutateAsync>[0]['reason'],
    details?: string,
  ): Promise<void> => {
    await createReportMutation.mutateAsync({
      targetType: 'ACTIVITY',
      targetId: activity.id,
      reason,
      details,
      alsoBlockUser: false,
      reportedUserId: activity.host.id,
    });
    showToast({ message: 'Report submitted. Our team will review this activity.' });
  };

  const submitFeedback = async (): Promise<void> => {
    if (!feedbackAnswer) return;
    try {
      await feedbackMutation.mutateAsync({ didHappen: feedbackAnswer });
      setFeedbackVisible(false);
      setFeedbackAnswer(null);
      showToast({ message: 'Thanks. Your feedback is private.' });
    } catch {
      showToast({ message: 'We couldn’t send your feedback. Please try again.' });
    }
  };

  const startDiff = new Date(activity.startTime).getTime() - Date.now();
  const leaveWarning = startDiff < 2 * 60 * 60 * 1000;

  let footer: React.ReactNode;
  if (activity.status === 'CANCELLED') {
    footer = (
      <Button label="Find another plan" iconName="explore" onPress={navigateToExplore} fullWidth />
    );
  } else if (isTerminal) {
    footer =
      activity.status === 'COMPLETED' && activity.viewerStatus === 'JOINED' ? (
        <Button
          label="Share private feedback"
          variant="secondary"
          iconName="chat_bubble"
          onPress={() => setFeedbackVisible(true)}
          fullWidth
        />
      ) : activity.status === 'COMPLETED' && isHost ? (
        <Button
          label="Host it again"
          variant="primary"
          iconName="event"
          disabled={offline || ownProfileQuery.isLoading}
          onPress={hostActivityAgain}
          fullWidth
          testID="activity-host-again"
        />
      ) : (
        <Button label="This plan has ended" disabled fullWidth />
      );
  } else if (activity.viewerStatus === 'PENDING') {
    footer = (
      <Button
        label="Withdraw request"
        variant="secondary"
        disabled={offline || loadingMutation}
        loading={withdrawMutation.isPending}
        onPress={() => setWithdrawVisible(true)}
        fullWidth
      />
    );
  } else if (isConfirmed) {
    footer = (
      <View style={styles.footerActions}>
        <View style={styles.footerButtonRow}>
          <Button
            label={isHost ? 'Manage roster' : 'Open activity chat'}
            iconName={isHost ? 'groups' : 'chat_bubble'}
            variant={isHost ? 'secondary' : 'primary'}
            disabled={offline || (!isHost && !activity.conversationId)}
            onPress={() => {
              if (isHost) {
                router.push({
                  pathname: '/activities/[id]/participants',
                  params: { id: activity.id },
                });
              } else {
                openChat();
              }
            }}
            style={styles.flexOneBtn}
            testID={isHost ? 'activity-manage-requests' : 'activity-open-chat'}
          />
          {isHost && activity.conversationId ? (
            <Button
              label="Group chat"
              iconName="chat_bubble"
              disabled={offline}
              onPress={openChat}
              style={styles.flexOneBtn}
              testID="activity-open-chat"
            />
          ) : null}
        </View>
        {isHost ? (
          <Button
            label="Invite or add members"
            variant="tertiary"
            compact
            iconName="person_add"
            disabled={offline}
            onPress={() => setInvitesVisible(true)}
            testID="activity-host-invite-btn"
          />
        ) : (
          <Button
            label="Leave plan"
            variant="tertiary"
            compact
            disabled={offline || loadingMutation}
            onPress={() => setLeaveVisible(true)}
          />
        )}
      </View>
    );
  } else if (activity.status === 'IN_PROGRESS') {
    footer = <Button label="This plan is underway" disabled fullWidth />;
  } else if (isWaitlisted) {
    footer = (
      <View style={styles.footerActions}>
        <Button
          label={
            activity.viewerWaitlistPosition
              ? `On waitlist (#${activity.viewerWaitlistPosition}) · Leave`
              : 'On waitlist · Leave'
          }
          variant="secondary"
          disabled={offline || loadingMutation}
          loading={leaveWaitlistMutation.isPending}
          onPress={() => void handleLeaveWaitlist()}
          fullWidth
          testID="activity-leave-waitlist"
        />
      </View>
    );
  } else if (activity.isFull || activity.status === 'FULL') {
    footer = (
      <View style={styles.footerActions}>
        {activity.waitlistEnabled !== false ? (
          <Button
            label={
              activity.waitlistCount
                ? `Join waitlist (${activity.waitlistCount} waiting)`
                : 'Join waitlist'
            }
            disabled={offline || loadingMutation}
            loading={joinWaitlistMutation.isPending}
            onPress={() => void handleJoinWaitlist()}
            fullWidth
            testID="activity-join-waitlist"
          />
        ) : (
          <Button label="Activity full" disabled fullWidth />
        )}
        <Button
          label="Browse similar plans"
          variant="tertiary"
          compact
          onPress={navigateToExplore}
        />
      </View>
    );
  } else if (activity.joinRule === 'APPROVAL_REQUIRED') {
    footer = (
      <Button
        label="Request to join"
        disabled={offline || loadingMutation}
        onPress={openJoinFlow}
        fullWidth
        testID="activity-request-join"
      />
    );
  } else {
    footer = (
      <SwipeToJoinButton
        label={`Swipe to join · ${activity.costLabel}`}
        confirmLabel="Release to join!"
        iconName="double_arrow"
        disabled={offline || loadingMutation}
        loading={joinMutation.isPending}
        onTrigger={openJoinFlow}
        testID="activity-join"
      />
    );
  }

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}
      testID="screen-SCR-ACT-01"
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: 132 + insets.bottom }}
        showsVerticalScrollIndicator={false}
        testID="activity-detail-scroll"
      >
        <View style={[styles.hero, { backgroundColor: colors.surfaceContainerHigh }]}>
          {hasRemoteCover ? (
            <Image
              source={{ uri: activity.coverUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={180}
              accessibilityLabel={`${activity.category.name} activity cover`}
            />
          ) : (
            <EditorialIllustration
              name={coverIllustration.key}
              width="100%"
              height={300}
              borderRadius={0}
            />
          )}
          <View style={[styles.heroTop, { paddingTop: insets.top + 8 }]}>
            <IconButton
              iconName="arrow_back"
              accessibilityLabel="Go back"
              surface="elevated"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/(tabs)/explore')
              }
            />
            <View style={styles.heroActions}>
              <IconButton
                iconName="share"
                accessibilityLabel="Share activity"
                surface="elevated"
                disabled={createActivityShareInvite.isPending || offline}
                onPress={() => void shareActivity()}
              />
              <IconButton
                iconName="event"
                accessibilityLabel="Add to calendar"
                surface="elevated"
                onPress={() => void addToCalendar()}
                testID="activity-add-to-calendar"
              />
              <IconButton
                iconName="more_vert"
                accessibilityLabel="More activity actions"
                surface="elevated"
                onPress={() => setMenuVisible(true)}
                testID="activity-more-options"
              />
            </View>
          </View>
          <PillBadge
            label={activity.category.name}
            tone="inverse"
            iconName="explore"
            style={styles.categoryBadge}
          />
        </View>

        <View
          style={[
            styles.contentSheet,
            elevation.level1,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
              marginTop: -24,
            },
          ]}
        >
          {activity.status === 'CANCELLED' ? (
            <StatusBanner label="This plan was cancelled by the host." tone="error" />
          ) : activity.viewerStatus === 'JOINED' ? (
            <StatusBanner label="You’re going! Your meetup details are unlocked." tone="success" />
          ) : activity.viewerStatus === 'PENDING' ? (
            <StatusBanner label="Your request is waiting for the host." tone="warning" />
          ) : isWaitlisted ? (
            <StatusBanner
              label={
                activity.viewerWaitlistPosition
                  ? `You’re #${activity.viewerWaitlistPosition} on the waitlist.`
                  : 'You’re on the waitlist for a spot.'
              }
              tone="warning"
            />
          ) : activity.isFull ? (
            <StatusBanner label="This plan has no spots left." tone="warning" />
          ) : null}

          {offline ? (
            <View
              style={[
                styles.offlineNotice,
                { backgroundColor: colors.warningContainer, borderRadius: radii.md },
              ]}
            >
              <AppIcon name="wifi_off" size={18} color={colors.onWarningContainer} />
              <Text
                style={[
                  getTextStyle('body-sm', fontsLoaded),
                  styles.flexText,
                  { color: colors.onWarningContainer },
                ]}
              >
                You’re offline. Cached details are read-only until you reconnect.
              </Text>
            </View>
          ) : null}

          <View style={styles.attendanceRow}>
            <AvatarStack
              members={confirmedMembers.map((member) => ({
                id: member.userId,
                name: member.displayName,
                avatarUri: member.avatarUrl,
              }))}
              totalCount={activity.joinedCount}
              maxVisible={3}
              size={36}
              testID="activity-participant-stack"
            />
            <PillBadge
              label={`${activity.joinedCount}/${activity.maxParticipants} going`}
              tone="inverse"
              iconName="groups"
              style={styles.attendanceBadge}
            />
            {activity.isPrivate || (activity.visibility && activity.visibility !== 'PUBLIC') ? (
              <PillBadge
                label={
                  activity.visibility === 'PRIVATE'
                    ? 'Private · Invite-only'
                    : activity.visibility === 'CONNECTIONS'
                      ? 'Connections only'
                      : activity.visibility === 'COMMUNITY_ONLY'
                        ? 'Community only'
                        : 'Unlisted'
                }
                tone="neutral"
                iconName="lock"
              />
            ) : (
              <PillBadge label="Public" tone="primary" iconName="public" />
            )}
            {activity.recurrence && activity.recurrence.rule !== 'NONE' ? (
              <PillBadge
                label={`Repeat · ${activity.recurrence.rule.charAt(0) + activity.recurrence.rule.slice(1).toLowerCase()}${
                  activity.recurrence.count ? ` ×${activity.recurrence.count}` : ''
                }`}
                tone="secondary"
                iconName="history"
              />
            ) : null}
            {activity.vibeTags.slice(0, 2).map((tag) => (
              <PillBadge key={tag} label={tag.replace(/_/g, ' ')} tone="tertiary" />
            ))}
          </View>

          {activity.viewerInvitation?.status === 'PENDING' && activity.viewerStatus === 'NONE' ? (
            <View
              style={[
                styles.inviteCard,
                {
                  backgroundColor: colors.secondaryContainer,
                  borderRadius: radii.xl,
                },
              ]}
              testID="activity-pending-invitation-card"
            >
              <AppIcon name="mail" size={20} color={colors.onSecondaryContainer} />
              <View style={styles.inviteCopy}>
                <Text
                  style={[
                    getTextStyle('title-sm', fontsLoaded),
                    { color: colors.onSecondaryContainer },
                  ]}
                >
                  {`${activity.viewerInvitation.inviterName ?? activity.host.displayName} invited you`}
                </Text>
                {activity.viewerInvitation.message ? (
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSecondaryContainer },
                    ]}
                  >
                    “{activity.viewerInvitation.message}”
                  </Text>
                ) : null}
                <View style={styles.footerButtonRow}>
                  <Button
                    label="Decline"
                    variant="secondary"
                    compact
                    loading={respondInviteMutation.isPending}
                    onPress={() =>
                      void respondInviteMutation
                        .mutateAsync({
                          invitationId: activity.viewerInvitation?.id ?? '',
                          decision: 'DECLINED',
                        })
                        .then(() => showToast({ message: 'Invitation declined.' }))
                    }
                    style={styles.flexOneBtn}
                  />
                  <Button
                    label="Accept invite"
                    compact
                    loading={respondInviteMutation.isPending}
                    onPress={() =>
                      void respondInviteMutation
                        .mutateAsync({
                          invitationId: activity.viewerInvitation?.id ?? '',
                          decision: 'ACCEPTED',
                        })
                        .then((res) =>
                          showToast({
                            message:
                              res.outcome === 'JOINED'
                                ? 'Invitation accepted — you are in!'
                                : 'Invitation accepted!',
                          }),
                        )
                    }
                    style={styles.flexOneBtn}
                  />
                </View>
              </View>
            </View>
          ) : null}

          <Text
            accessibilityRole="header"
            style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onSurface }]}
          >
            {activity.title}
          </Text>

          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            <View style={styles.infoRow}>
              <AppIcon name="event" size={20} color={colors.primary} />
              <View style={styles.infoCopy}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {schedule.date} · {schedule.time}
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  India Standard Time
                </Text>
              </View>
            </View>
            <View style={[styles.infoDivider, { backgroundColor: colors.outlineVariant }]} />
            <View style={styles.infoRow}>
              <AppIcon name="location_on" size={20} color={colors.primary} />
              <View style={styles.infoCopy}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {activity.venueName}
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {activity.neighborhood.name} · {activity.venueAddress}
                </Text>
              </View>
              {isConfirmed ? (
                <Button
                  label="Map"
                  variant="secondary"
                  compact
                  iconName="map"
                  onPress={openDirections}
                  testID="activity-inline-map-button"
                />
              ) : null}
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoRow}>
              <AppIcon name="check_circle" size={20} color={colors.primary} />
              <View style={styles.infoCopy}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {activity.costLabel}
                </Text>
                {activity.costNote ? (
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {activity.costNote}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <MeetupGateCard
            unlocked={isConfirmed}
            instructions={activity.meetingPointInstructions}
            onDirections={openDirections}
          />

          <View style={styles.section}>
            <View style={styles.descriptionHeaderRow}>
              <SectionTitle>Descriptions</SectionTitle>
              <View style={styles.descriptionActions}>
                {!isHost ? (
                  <Button
                    label="Message"
                    variant="secondary"
                    compact
                    iconName="chat_bubble_outline"
                    loading={directConversation.isPending}
                    onPress={() => void messageHost()}
                    testID="activity-message-host"
                  />
                ) : null}
                <IconButton
                  iconName="bookmark"
                  filled={activity.isSaved}
                  accessibilityLabel={`${activity.isSaved ? 'Remove' : 'Save'} ${activity.title}`}
                  surface="neutral"
                  loading={savedMutation.isSaving(activity.id)}
                  onPress={() => savedMutation.toggle(savedActivity)}
                  testID="activity-description-bookmark"
                />
              </View>
            </View>
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {activity.description}
            </Text>
            {activity.guidelines ? (
              <View
                style={[
                  styles.guidelines,
                  {
                    borderLeftColor: colors.secondary,
                    backgroundColor: colors.surfaceContainerLow,
                  },
                ]}
              >
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  Host guidelines
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {activity.guidelines}
                </Text>
              </View>
            ) : null}
          </View>

          {isConfirmed ? (
            <View style={styles.quickPassRow}>
              <Button
                label="Check-in Pass"
                variant="secondary"
                compact
                iconName="qr_code_2"
                onPress={() =>
                  router.push(`/activities/${activity.id}/check-in` as Href)
                }
                testID="activity-checkin-pass"
              />
              {activity.status === 'COMPLETED' ? (
                <Button
                  label="Rate & Review"
                  variant="secondary"
                  compact
                  iconName="star"
                  onPress={() =>
                    router.push(`/activities/${activity.id}/review` as Href)
                  }
                  testID="activity-rate-review"
                />
              ) : null}
            </View>
          ) : null}

          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`View ${activity.host.displayName} profile`}
            onPress={() =>
              router.push({
                pathname: '/people/[userId]',
                params: { userId: activity.host.id, sourceActivityId: activity.id },
              })
            }
            style={[
              styles.hostCard,
              { borderColor: colors.outlineVariant, borderRadius: radii.xl },
            ]}
          >
            <Avatar name={activity.host.displayName} uri={activity.host.avatarUrl} size={48} />
            <View style={styles.hostCopy}>
              <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
                {activity.host.displayName}
              </Text>
              <View style={styles.hostTrustRow}>
                {activity.host.emailVerified ? (
                  <PillBadge label="Email verified" tone="success" iconName="verified" />
                ) : null}
                {(activity.host as { ratingAvg?: number }).ratingAvg ? (
                  <PillBadge
                    label={`${Number((activity.host as { ratingAvg?: number }).ratingAvg).toFixed(1)} ★`}
                    tone="secondary"
                    iconName="star"
                  />
                ) : null}
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Hosted {activity.host.hostedCompletedCount}{' '}
                  {activity.host.hostedCompletedCount === 1 ? 'plan' : 'plans'}
                </Text>
              </View>
            </View>
          </Pressable>

          <View style={styles.participantsPreview}>
            <View style={styles.previewCopy}>
              <SectionTitle>Who’s going</SectionTitle>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {activity.joinedCount} confirmed {activity.joinedCount === 1 ? 'person' : 'people'}
              </Text>
            </View>
            <AvatarStack
              members={confirmedMembers.slice(0, 3).map((member) => ({
                id: member.userId,
                name: member.displayName,
                avatarUri: member.avatarUrl,
              }))}
              totalCount={activity.joinedCount}
              maxVisible={3}
              size={28}
              testID="activity-participant-preview"
            />
            <Button
              label="See all"
              variant="tertiary"
              compact
              onPress={() =>
                router.push({
                  pathname: '/activities/[id]/participants',
                  params: { id: activity.id },
                })
              }
            />
          </View>

          {activity.community ? (
            <Pressable
              onPress={() =>
                router.push(`/communities/${activity.community?.id ?? ''}` as Href)
              }
              style={[
                styles.communityPill,
                { backgroundColor: colors.secondaryContainer, borderRadius: radii.full },
              ]}
            >
              <AppIcon name="groups" size={18} color={colors.onSecondaryContainer} />
              <Text
                style={[
                  getTextStyle('label-md', fontsLoaded),
                  { color: colors.onSecondaryContainer },
                ]}
              >
                With {activity.community.name}
              </Text>
              <AppIcon name="chevron_right" size={16} color={colors.onSecondaryContainer} />
            </Pressable>
          ) : null}

          {connectionSuggestionsQuery.data?.length && connectionSuggestionsQuery.data.length > 0 ? (
            <View style={styles.connectionSuggestionsSection}>
              <SectionTitle>You might also know</SectionTitle>
              <View style={styles.connectionSuggestionsRow}>
                {connectionSuggestionsQuery.data.map((suggestion) => (
                  <Pressable
                    key={suggestion.userId}
                    style={[
                      styles.connectionSuggestionCard,
                      { backgroundColor: colors.surfaceContainerLowest },
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: '/people/[userId]',
                        params: { userId: suggestion.userId },
                      })
                    }
                  >
                    <Avatar
                      uri={suggestion.avatarUrl}
                      name={suggestion.displayName}
                      size={44}
                    />
                    <View style={styles.connectionSuggestionInfo}>
                      <Text style={styles.connectionSuggestionName}>
                        {suggestion.displayName}
                      </Text>
                      <Text style={[styles.connectionSuggestionShared, { color: colors.onSurfaceVariant }]}>
                        {suggestion.sharedInterestCount} shared interest{suggestion.sharedInterestCount !== 1 ? 's' : ''}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          elevation.level2,
          {
            paddingBottom: Math.max(insets.bottom, 12),
            backgroundColor: colors.surfaceContainerLowest,
            borderTopColor: colors.outlineVariant,
          },
        ]}
      >
        {footer}
      </View>

      <SafetyChecklistSheet
        visible={safetyVisible}
        loading={joinMutation.isPending}
        onClose={() => setSafetyVisible(false)}
        onConfirm={() => void confirmJoin()}
      />
      <RequestJoinSheet
        visible={requestVisible}
        loading={joinMutation.isPending}
        onClose={() => setRequestVisible(false)}
        onSubmit={(introNote) => void confirmJoin(introNote)}
      />
      <BottomSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title="Plan actions"
        testID="activity-menu-sheet"
      >
        {isHost && ['DRAFT', 'PUBLISHED', 'FULL'].includes(activity.status) ? (
          <>
            <Button
              label="Edit plan"
              variant="secondary"
              iconName="edit"
              fullWidth
              onPress={() => {
                setMenuVisible(false);
                router.push({ pathname: '/activities/[id]/edit', params: { id: activity.id } });
              }}
            />
            <Button
              label="Invite or add members"
              variant="secondary"
              iconName="person_add"
              fullWidth
              onPress={() => {
                setMenuVisible(false);
                setInvitesVisible(true);
              }}
            />
          </>
        ) : null}
        <Button
          label="Report this plan"
          variant="secondary"
          iconName="flag"
          fullWidth
          onPress={() => {
            setMenuVisible(false);
            setReportSheetVisible(true);
          }}
          testID="activity-report-button"
        />
        <Button
          label="Meet safely guide"
          variant="secondary"
          iconName="shield"
          fullWidth
          onPress={() => {
            setMenuVisible(false);
            setInfoSheet('guide');
          }}
        />
        <Button
          label="Emergency information"
          variant="secondary"
          iconName="help"
          fullWidth
          onPress={() => {
            setMenuVisible(false);
            setInfoSheet('emergency');
          }}
        />
      </BottomSheet>
      <BottomSheet
        visible={infoSheet === 'guide'}
        onClose={() => setInfoSheet(null)}
        title="Meet safely"
        testID="meet-safely-sheet"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Meet at the public venue, tell someone you trust, keep logistics in the activity chat, and
          arrange your own transport.
        </Text>
        <Button label="Got it" onPress={() => setInfoSheet(null)} fullWidth />
      </BottomSheet>
      <BottomSheet
        visible={infoSheet === 'emergency'}
        onClose={() => setInfoSheet(null)}
        title="Emergency information"
        testID="emergency-info-sheet"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          For immediate help in India, call the national emergency number.
        </Text>
        <Button
          label="Call 112"
          variant="destructive"
          iconName="help"
          fullWidth
          onPress={() => void Linking.openURL('tel:112')}
        />
        <Button
          label="Call Pune police · 100"
          variant="secondary"
          fullWidth
          onPress={() => void Linking.openURL('tel:100')}
        />
        <Button
          label="Call ambulance · 108"
          variant="secondary"
          fullWidth
          onPress={() => void Linking.openURL('tel:108')}
        />
      </BottomSheet>
      <BottomSheet
        visible={fullRaceVisible}
        onClose={() => setFullRaceVisible(false)}
        title="That last spot was just taken"
        testID="activity-full-recovery"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          This plan filled while you were joining. You can join the waitlist or browse other plans
          nearby.
        </Text>
        {activity.waitlistEnabled !== false ? (
          <Button
            label="Join waitlist"
            iconName="queue"
            fullWidth
            loading={joinWaitlistMutation.isPending}
            onPress={() => void handleJoinWaitlist()}
          />
        ) : null}
        <Button
          label="Save for later"
          variant="secondary"
          iconName="bookmark"
          fullWidth
          loading={savedMutation.isSaving(activity.id)}
          onPress={() => savedMutation.toggle(savedActivity)}
        />
        <Button
          label="Browse similar plans"
          iconName="explore"
          fullWidth
          onPress={() => {
            setFullRaceVisible(false);
            navigateToExplore();
          }}
        />
      </BottomSheet>
      <BottomSheet
        visible={joinSuccessVisible}
        onClose={() => setJoinSuccessVisible(false)}
        title="You’re going!"
        testID="join-success-sheet"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your spot is confirmed. The exact meetup point and activity chat are now available.
        </Text>
        <Button
          label="View meetup point"
          variant="secondary"
          iconName="location_on"
          fullWidth
          onPress={() => {
            setJoinSuccessVisible(false);
            openDirections();
          }}
        />
        <Button
          label="Open activity chat"
          iconName="chat_bubble"
          fullWidth
          disabled={!activity.conversationId}
          onPress={() => {
            setJoinSuccessVisible(false);
            openChat();
          }}
        />
      </BottomSheet>
      <BottomSheet
        visible={feedbackVisible}
        onClose={() => setFeedbackVisible(false)}
        title="Private activity feedback"
        testID="activity-feedback-sheet"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your answer is private and won’t appear as a public rating.
        </Text>
        <Button
          label="Yes, it happened"
          variant={feedbackAnswer === 'YES' ? 'primary' : 'secondary'}
          fullWidth
          onPress={() => setFeedbackAnswer('YES')}
        />
        <Button
          label="The host didn’t show"
          variant={feedbackAnswer === 'HOST_NO_SHOW' ? 'primary' : 'secondary'}
          fullWidth
          onPress={() => setFeedbackAnswer('HOST_NO_SHOW')}
        />
        <Button
          label="It was cancelled late"
          variant={feedbackAnswer === 'CANCELLED_LATE' ? 'primary' : 'secondary'}
          fullWidth
          onPress={() => setFeedbackAnswer('CANCELLED_LATE')}
        />
        <Button
          label="Send private feedback"
          loading={feedbackMutation.isPending}
          disabled={!feedbackAnswer}
          fullWidth
          onPress={() => void submitFeedback()}
        />
      </BottomSheet>
      <ConfirmDialog
        visible={leaveVisible}
        title="Leave this plan?"
        message={
          leaveWarning
            ? startDiff < 0
              ? 'This plan has started. Leaving now will free your spot for someone else.'
              : 'This plan starts in less than 2 hours. Leaving now will free your spot for someone else.'
            : 'Your spot will be freed for another person.'
        }
        confirmLabel="Leave plan"
        cancelLabel="Keep my spot"
        destructive
        loading={leaveMutation.isPending}
        onCancel={() => setLeaveVisible(false)}
        onConfirm={() => void confirmLeave()}
      />
      <ConfirmDialog
        visible={withdrawVisible}
        title="Withdraw your request?"
        message="The host will no longer be able to approve this request. You can request to join again while spots remain."
        confirmLabel="Withdraw request"
        cancelLabel="Keep request"
        destructive
        loading={withdrawMutation.isPending}
        onCancel={() => setWithdrawVisible(false)}
        onConfirm={() => void confirmWithdraw()}
      />
      <ReportReasonBottomSheet
        visible={reportSheetVisible}
        onClose={() => setReportSheetVisible(false)}
        targetLabel={activity.title}
        onSubmit={handleSubmitReport}
        loading={createReportMutation.isPending}
        testID="activity-report-sheet"
      />
      {isHost ? (
        <ActivityInvitesSheet
          visible={invitesVisible}
          activityId={activity.id}
          activityTitle={activity.title}
          existingMemberIds={confirmedMembers.map((m) => m.userId)}
          onClose={() => setInvitesVisible(false)}
        />
      ) : null}
    </View>
  );
}

export default function ActivityDetailScreen(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const query = useActivityDetailQuery(activityId);
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  useEffect(() => {
    if (!query.data && query.isError && isUnavailableError(query.error)) {
      showToast({
        message: isPrivateAccessDeniedError(query.error)
          ? 'This activity is private. Only invited members can open it.'
          : 'This plan is no longer available.',
      });
    }
  }, [query.data, query.error, query.isError, showToast]);

  if (query.isPending) {
    return (
      <View
        style={[styles.loadingState, { backgroundColor: colors.surfaceContainerLowest }]}
        testID="screen-SCR-ACT-01"
      >
        <SkeletonLoader
          variant="block"
          count={1}
          height={280}
          accessibilityLabel="Loading activity details"
        />
        <SkeletonLoader
          variant="card"
          count={3}
          accessibilityLabel="Loading activity information"
        />
      </View>
    );
  }

  if (!query.data) {
    const privateDenied = isPrivateAccessDeniedError(query.error);
    const unavailable = isUnavailableError(query.error);
    return (
      <View
        style={[styles.emptyRoot, { backgroundColor: colors.surfaceContainerLowest }]}
        testID="screen-SCR-ACT-01"
      >
        <EmptyState
          title={
            privateDenied
              ? 'Private activity'
              : unavailable
                ? 'This plan is unavailable'
                : 'Couldn’t load this plan'
          }
          message={
            privateDenied
              ? 'Only invited members and participants can access this private plan.'
              : unavailable
                ? 'It may have ended or is no longer available.'
                : 'Check your connection and try loading the details again.'
          }
          iconName={privateDenied ? 'lock' : unavailable ? 'explore' : 'wifi_off'}
          primaryActionLabel={unavailable ? 'Explore Pune plans' : 'Try again'}
          onPrimaryAction={
            unavailable ? () => router.replace('/(tabs)/explore') : () => void query.refetch()
          }
          carded={false}
        />
      </View>
    );
  }

  return <ActivityDetailContent activity={query.data} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingState: { flex: 1, padding: 16, gap: 16 },
  emptyRoot: { flex: 1, justifyContent: 'center', padding: 24 },
  hero: { height: 300, position: 'relative', overflow: 'hidden' },
  heroTop: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryBadge: { position: 'absolute', bottom: 42, left: 20 },
  contentSheet: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28, gap: 20 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  offlineNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  flexText: { flex: 1, flexShrink: 1 },
  attendanceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  attendanceBadge: { marginLeft: 2 },
  infoCard: { padding: 16, borderWidth: 1, gap: 13 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  infoCopy: { flex: 1, gap: 3 },
  infoDivider: { height: StyleSheet.hairlineWidth, marginLeft: 32 },
  section: { gap: 10 },
  descriptionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  descriptionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickPassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  guidelines: { borderLeftWidth: 3, padding: 12, gap: 4, borderRadius: 8 },
  hostCard: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderWidth: 1 },
  hostCopy: { flex: 1, gap: 6 },
  hostTrustRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  participantsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  previewCopy: { gap: 4 },
  communityPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  connectionSuggestionsSection: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  connectionSuggestionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  connectionSuggestionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 12,
  },
  connectionSuggestionInfo: { gap: 2 },
  connectionSuggestionName: {
    fontSize: 14,
    fontWeight: '600',
  },
  connectionSuggestionShared: {
    fontSize: 11,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerActions: { gap: 6 },
  footerButtonRow: { flexDirection: 'row', gap: 10 },
  flexOneBtn: { flex: 1 },
  inviteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
  },
  inviteCopy: {
    flex: 1,
    gap: 8,
  },
});
