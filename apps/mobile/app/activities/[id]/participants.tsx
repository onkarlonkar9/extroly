import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  Avatar,
  Button,
  ConfirmDialog,
  EmptyState,
  PillBadge,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../../src/shared/components';
import { BottomSheet } from '../../../src/shared/components/BottomSheet';
import { AppIcon } from '../../../src/shared/components/AppIcon';
import { IconButton } from '../../../src/shared/components/IconButton';
import { PendingRequestCard } from '../../../src/features/activities/components/PendingRequestCard';
import { ActivityInvitesSheet } from '../../../src/features/activities/components/ActivityInvitesSheet';
import {
  RemoveParticipantDialog,
  type ParticipantRemovalReason,
} from '../../../src/features/activities/components/RemoveParticipantDialog';
import {
  activityQueryKeys,
  useActivityDetailQuery,
  useActivityParticipantsQuery,
  useApproveActivityRequestMutation,
  useRejectActivityRequestMutation,
  useRemoveActivityParticipantMutation,
} from '../../../src/features/activities/hooks/useActivityDetail';
import {
  useInterestsQuery,
  usePublicProfileQuery,
} from '../../../src/features/profile/hooks/useProfileQueries';
import { isApiClientError } from '../../../src/shared/api/types';
import { useNetworkStore } from '../../../src/shared/store/networkStore';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';
import { useBlockUserMutation } from '../../../src/features/safety/hooks/useSafetyMutations';

type RosterTab = 'requests' | 'confirmed';

function MemberPreviewSheet({
  userId,
  onClose,
  onOpenProfile,
}: {
  userId: string | null;
  onClose: () => void;
  onOpenProfile: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const profileQuery = usePublicProfileQuery(userId ?? '');
  const interestsQuery = useInterestsQuery();
  const profile = profileQuery.data;

  return (
    <BottomSheet
      visible={Boolean(userId)}
      onClose={onClose}
      title="Participant profile"
      testID="participant-profile-preview"
    >
      {profileQuery.isPending ? (
        <SkeletonLoader
          variant="listRow"
          count={2}
          accessibilityLabel="Loading participant profile"
        />
      ) : profile ? (
        <View style={styles.memberPreview}>
          <View style={styles.memberIdentity}>
            <Avatar name={profile.displayName} uri={profile.avatarUrl} size={80} />
            <View style={styles.memberCopy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                {profile.displayName}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {profile.neighborhood?.name ? `${profile.neighborhood.name} · ` : ''}Pune
              </Text>
            </View>
          </View>
          {profile.bio ? (
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {profile.bio}
            </Text>
          ) : null}
          {profile.sharedInterestIds.length > 0 ? (
            <View style={styles.interestWrap}>
              {profile.sharedInterestIds.map((interestId) => {
                const interest = interestsQuery.data?.find((item) => item.id === interestId);
                if (!interest) return null;
                return <PillBadge key={interestId} label={interest.name} tone="secondary" />;
              })}
            </View>
          ) : null}
          {profile.stats ? (
            <View
              style={[
                styles.previewStat,
                { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
              ]}
            >
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Attended {profile.stats.attendedCount} plans · Hosted{' '}
                {profile.stats.hostedCompletedCount}
              </Text>
            </View>
          ) : profile.isLimited ? (
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              This member’s profile is limited.
            </Text>
          ) : null}
          <Button label="View full profile" fullWidth onPress={onOpenProfile} />
          <Button label="Close" variant="secondary" fullWidth onPress={onClose} />
        </View>
      ) : (
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          This profile is unavailable.
        </Text>
      )}
    </BottomSheet>
  );
}

export default function ActivityParticipantsScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const detailQuery = useActivityDetailQuery(activityId);
  const activity = detailQuery.data;
  const isHost = activity?.viewerStatus === 'HOST';
  const [participantOffset, setParticipantOffset] = useState(0);
  const participantsQuery = useActivityParticipantsQuery(activityId, Boolean(activity), {
    limit: 20,
    offset: participantOffset,
  });
  const interestsQuery = useInterestsQuery();
  const queryClient = useQueryClient();
  const approveMutation = useApproveActivityRequestMutation(activityId);
  const rejectMutation = useRejectActivityRequestMutation(activityId);
  const removeMutation = useRemoveActivityParticipantMutation(activityId);
  const blockMutation = useBlockUserMutation();
  const showToast = useToastStore((state) => state.showToast);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const [tab, setTab] = useState<RosterTab>('requests');
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);
  const [actionsTarget, setActionsTarget] = useState<{ userId: string; name: string } | null>(null);
  const [blockTarget, setBlockTarget] = useState<{ userId: string; name: string } | null>(null);
  const [previewUserId, setPreviewUserId] = useState<string | null>(null);
  const [invitesVisible, setInvitesVisible] = useState(false);

  const requests = isHost ? (participantsQuery.data?.pendingRequests ?? []) : [];
  const confirmed = participantsQuery.data?.items ?? [];
  const hasMore = participantsQuery.data?.hasMore ?? false;
  const interestsById = new Map(
    (interestsQuery.data ?? []).map((interest) => [interest.id, interest.name]),
  );
  const isAtCapacity = Boolean(
    activity && (activity.isFull || activity.joinedCount >= activity.maxParticipants),
  );

  useEffect(() => {
    if (!isHost) setTab('confirmed');
  }, [isHost]);

  useEffect(() => {
    setParticipantOffset(0);
  }, [activityId]);

  const refreshRoster = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: activityQueryKeys.detail(activityId) }),
      queryClient.invalidateQueries({ queryKey: activityQueryKeys.participants(activityId) }),
      queryClient.invalidateQueries({ queryKey: ['activities', 'me'] }),
    ]);
  };

  const approve = async (requestId: string, displayName: string): Promise<void> => {
    setBusyRequestId(requestId);
    try {
      await approveMutation.mutateAsync(requestId);
      showToast({ message: `${displayName} is confirmed for the plan.` });
    } catch (error) {
      if (isApiClientError(error) && error.code === 'ACTIVITY_FULL') {
        showToast({ message: 'The activity is now full. Remaining requests have been closed.' });
        await refreshRoster();
      } else {
        showToast({ message: 'We couldn’t approve this request. Please try again.' });
        await refreshRoster();
      }
    } finally {
      setBusyRequestId(null);
    }
  };

  const decline = async (requestId: string): Promise<void> => {
    setBusyRequestId(requestId);
    try {
      await rejectMutation.mutateAsync(requestId);
      showToast({ message: 'The request was declined.' });
    } catch {
      showToast({ message: 'We couldn’t decline this request. Please try again.' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const removeParticipant = async (reason: ParticipantRemovalReason): Promise<void> => {
    if (!removeTarget) return;
    try {
      await removeMutation.mutateAsync({ userId: removeTarget.userId, reason });
      showToast({ message: `${removeTarget.name} was removed from the plan.` });
      setRemoveTarget(null);
    } catch {
      showToast({ message: 'We couldn’t remove this participant. Please try again.' });
    }
  };

  if (detailQuery.isPending || (activity && participantsQuery.isPending)) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <SkeletonLoader variant="listRow" count={4} accessibilityLabel="Loading participants" />
      </View>
    );
  }

  if (!activity || !participantsQuery.data) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <EmptyState
          title="Participants unavailable"
          message="This plan or its participant list is no longer available."
          iconName="groups"
          primaryActionLabel="Back to plan"
          onPrimaryAction={() =>
            router.replace({ pathname: '/activities/[id]', params: { id: activityId } })
          }
          carded={false}
        />
      </View>
    );
  }

  const showRequestTab = isHost;

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      testID="screen-SCR-ACT-02"
    >
      <TopAppHeader
        variant="stickyBar"
        title={isHost ? 'Manage participants' : 'Who’s joining'}
        onBackPress={() => router.back()}
        rightSlot={
          isHost ? (
            <Button
              label="Invite"
              variant="secondary"
              compact
              iconName="person_add"
              disabled={offline}
              onPress={() => setInvitesVisible(true)}
              testID="participants-invite-btn"
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}>
          <Text
            style={[
              getTextStyle('headline-md', fontsLoaded),
              styles.title,
              { color: colors.onSurface },
            ]}
          >
            {activity.title}
          </Text>
          <PillBadge
            label={`${activity.joinedCount}/${activity.maxParticipants}`}
            tone="secondary"
          />
        </View>
        {isHost ? (
          <SegmentedTabPills
            items={[
              {
                key: 'requests',
                label: `Requests (${requests.length})`,
                iconName: 'notifications',
              },
              { key: 'confirmed', label: `Confirmed (${confirmed.length})`, iconName: 'groups' },
            ]}
            selectedKey={tab}
            onSelect={setTab}
            testID="participant-tabs"
          />
        ) : (
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            Confirmed roster · {confirmed.length}
          </Text>
        )}

        {offline ? (
          <View
            style={[
              styles.offlineNotice,
              { backgroundColor: colors.warningContainer, borderRadius: radii.lg },
            ]}
          >
            <AppIcon name="wifi_off" size={18} color={colors.onWarningContainer} />
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onWarningContainer, flex: 1 },
              ]}
            >
              You’re offline. The cached roster is read-only.
            </Text>
          </View>
        ) : null}

        {showRequestTab && tab === 'requests' ? (
          requests.length > 0 ? (
            <View style={styles.stack}>
              {requests.map((request) => (
                <PendingRequestCard
                  key={request.requestId}
                  request={request}
                  interestNamesById={interestsById}
                  busy={
                    busyRequestId === request.requestId ||
                    approveMutation.isPending ||
                    rejectMutation.isPending ||
                    offline
                  }
                  full={isAtCapacity}
                  onApprove={() => void approve(request.requestId, request.displayName)}
                  onDecline={() => void decline(request.requestId)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              title="All caught up"
              message="There are no pending join requests."
              iconName="check_circle"
              carded={false}
            />
          )
        ) : confirmed.length > 0 ? (
          <View
            style={[
              styles.roster,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            {confirmed.map((member, index) => {
              const hostMember = member.role === 'HOST';
              return (
                <View key={member.userId}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
                  ) : null}
                  <View style={styles.personRow}>
                    <Avatar name={member.displayName} uri={member.avatarUrl} size={44} />
                    <Pressable
                      accessible
                      accessibilityRole="button"
                      accessibilityLabel={`View ${member.displayName} profile`}
                      onPress={() => setPreviewUserId(member.userId)}
                      style={styles.personName}
                    >
                      <Text
                        style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}
                      >
                        {member.displayName}
                      </Text>
                      {hostMember ? (
                        <PillBadge label="Host" tone="secondary" iconName="verified" />
                      ) : null}
                    </Pressable>
                    {isHost && !hostMember ? (
                      <IconButton
                        iconName="more_vert"
                        accessibilityLabel={`Manage ${member.displayName}`}
                        surface="neutral"
                        disabled={
                          offline ||
                          activity.status === 'IN_PROGRESS' ||
                          activity.status === 'COMPLETED'
                        }
                        onPress={() =>
                          setActionsTarget({ userId: member.userId, name: member.displayName })
                        }
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
              {hasMore && (
                <View style={{ padding: 12 }}>
                  <Button
                    label="Load more"
                    variant="secondary"
                    fullWidth
                    onPress={() => setParticipantOffset((o) => o + 20)}
                    disabled={participantsQuery.isPending}
                  />
                </View>
              )}
            </View>
        ) : (
          <EmptyState
            title="No confirmed participants yet"
            message="Confirmed members will appear here."
            iconName="groups"
            carded={false}
          />
        )}

        {isHost ? (
          <View
            style={[
              styles.hostHint,
              { borderRadius: radii.lg, backgroundColor: colors.surfaceContainerLow },
            ]}
          >
            <AppIcon name="shield" size={18} color={colors.primary} />
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onSurfaceVariant, flex: 1 },
              ]}
            >
              Only you can review requests or remove participants from this plan.
            </Text>
          </View>
        ) : null}
      </ScrollView>
      <RemoveParticipantDialog
        visible={Boolean(removeTarget)}
        participantName={removeTarget?.name ?? 'this participant'}
        loading={removeMutation.isPending}
        onClose={() => setRemoveTarget(null)}
        onConfirm={(reason) => void removeParticipant(reason)}
      />
      <BottomSheet
        visible={Boolean(actionsTarget)}
        onClose={() => setActionsTarget(null)}
        title={actionsTarget ? `Manage ${actionsTarget.name}` : 'Manage participant'}
        testID="participant-actions"
      >
        <Button
          label="Remove from plan"
          variant="destructiveOutline"
          iconName="delete"
          fullWidth
          onPress={() => {
            setRemoveTarget(actionsTarget);
            setActionsTarget(null);
          }}
        />
        <Button
          label="Report participant"
          variant="secondary"
          iconName="flag"
          fullWidth
          onPress={() => {
            setActionsTarget(null);
            if (!actionsTarget) return;
            router.push({
              pathname: '/safety/report',
              params: {
                targetType: 'USER',
                targetId: actionsTarget.userId,
                targetLabel: actionsTarget.name,
                reportedUserId: actionsTarget.userId,
              },
            } as unknown as Href);
          }}
        />
        <Button
          label="Block participant"
          variant="tertiary"
          iconName="block"
          fullWidth
          onPress={() => {
            setActionsTarget(null);
            setBlockTarget(actionsTarget);
          }}
        />
      </BottomSheet>
      <ConfirmDialog
        visible={blockTarget !== null}
        title={`Block ${blockTarget?.name ?? 'this person'}?`}
        message="This removes any connection, withdraws pending requests, hides this profile, and locks your direct chat."
        confirmLabel="Block user"
        destructive
        loading={blockMutation.isPending}
        onCancel={() => setBlockTarget(null)}
        onConfirm={() => {
          if (!blockTarget) return;
          void blockMutation
            .mutateAsync(blockTarget.userId)
            .then(() => {
              showToast({ message: `${blockTarget.name} was blocked.` });
              setBlockTarget(null);
              void refreshRoster();
            })
            .catch(() =>
              showToast({ message: 'We couldn’t block this person. Please try again.' }),
            );
        }}
      />
      <MemberPreviewSheet
        userId={previewUserId}
        onClose={() => setPreviewUserId(null)}
        onOpenProfile={() => {
          if (!previewUserId) return;
          setPreviewUserId(null);
          router.push({
            pathname: '/people/[userId]',
            params: { userId: previewUserId, sourceActivityId: activityId },
          });
        }}
      />
      {isHost ? (
        <ActivityInvitesSheet
          visible={invitesVisible}
          activityId={activityId}
          activityTitle={activity.title}
          existingMemberIds={confirmed.map((m) => m.userId)}
          onClose={() => setInvitesVisible(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, padding: 16, gap: 12 },
  empty: { flex: 1, justifyContent: 'center', padding: 20 },
  content: { padding: 16, gap: 16, paddingBottom: 36 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  stack: { gap: 12 },
  offlineNotice: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12 },
  roster: { borderWidth: 1, paddingHorizontal: 14 },
  personRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 10 },
  personName: { flex: 1, gap: 5 },
  divider: { height: StyleSheet.hairlineWidth },
  hostHint: { flexDirection: 'row', gap: 9, alignItems: 'center', padding: 12 },
  memberPreview: { gap: 16 },
  memberIdentity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  memberCopy: { flex: 1, gap: 4 },
  interestWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  previewStat: { padding: 12 },
});
