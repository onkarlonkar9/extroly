import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Avatar,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { BottomSheet } from '../../src/shared/components/BottomSheet';
import { ConfirmDialog } from '../../src/shared/components/ConfirmDialog';
import { IconButton } from '../../src/shared/components/IconButton';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { ConnectNoteModal } from '../../src/features/connections/components/ConnectNoteModal';
import {
  useAcceptConnectionRequestMutation,
  useCreateConnectionRequestMutation,
  useDeclineConnectionRequestMutation,
  useRemoveConnectionMutation,
} from '../../src/features/connections/hooks/useConnections';
import { usePublicProfileQuery } from '../../src/features/profile/hooks/useProfileQueries';
import { useCreateDirectConversationMutation } from '../../src/features/messaging/hooks/useConversations';
import { useBlockUserMutation } from '../../src/features/safety/hooks/useSafetyMutations';
import { isApiClientError } from '../../src/shared/api/types';
import { useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function firstParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function formatPlanDate(value: string): string {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function PublicMemberProfileScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const params = useLocalSearchParams<{
    userId?: string | string[];
    sourceActivityId?: string | string[];
    sourceCommunityId?: string | string[];
  }>();
  const userId = firstParam(params.userId) ?? '';
  const sourceActivityId = firstParam(params.sourceActivityId);
  const sourceCommunityId = firstParam(params.sourceCommunityId);
  const profileQuery = usePublicProfileQuery(userId);
  const showToast = useToastStore((state) => state.showToast);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const createMutation = useCreateConnectionRequestMutation();
  const acceptMutation = useAcceptConnectionRequestMutation();
  const declineMutation = useDeclineConnectionRequestMutation();
  const removeMutation = useRemoveConnectionMutation();
  const directMessageMutation = useCreateDirectConversationMutation();
  const blockMutation = useBlockUserMutation();
  const [noteVisible, setNoteVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [removeConfirmVisible, setRemoveConfirmVisible] = useState(false);
  const [safetyAction, setSafetyAction] = useState<'block' | 'report' | null>(null);

  const profile = profileQuery.data;
  const sharedInterestIds = useMemo(() => new Set(profile?.sharedInterestIds ?? []), [profile]);
  const sharedActivities = profile?.mutualActivities ?? [];
  const sharedCommunities = profile?.sharedCommunities ?? [];
  const requestContext = sourceActivityId
    ? { sourceActivityId }
    : sourceCommunityId
      ? { sourceCommunityId }
      : sharedActivities[0]
        ? { sourceActivityId: sharedActivities[0].id }
        : sharedCommunities[0]
          ? { sourceCommunityId: sharedCommunities[0].id }
          : null;

  const sendRequest = async (introNote?: string): Promise<void> => {
    if (!profile || !requestContext) return;
    try {
      await createMutation.mutateAsync({
        recipientUserId: profile.id,
        ...requestContext,
        ...(introNote ? { introNote } : {}),
      });
      setNoteVisible(false);
      showToast({ message: `Connection request sent to ${profile.displayName}.` });
    } catch (error) {
      setNoteVisible(false);
      if (isApiClientError(error) && error.code === 'CONNECTION_COOLDOWN_ACTIVE') {
        showToast({ message: 'Request cannot be sent right now.' });
      } else if (isApiClientError(error) && error.code === 'NO_SHARED_CONTEXT') {
        showToast({ message: 'Connect after sharing a plan or community together.' });
      } else if (isApiClientError(error) && error.code === 'BLOCKED_USER') {
        showToast({ message: 'This profile is unavailable.' });
        await profileQuery.refetch();
      } else {
        showToast({ message: 'We couldn’t send the request. Please try again.' });
      }
    }
  };

  const respondToRequest = async (action: 'accept' | 'decline'): Promise<void> => {
    if (!profile?.connectionRequestId) return;
    try {
      if (action === 'accept') await acceptMutation.mutateAsync(profile.connectionRequestId);
      else await declineMutation.mutateAsync(profile.connectionRequestId);
      showToast({ message: action === 'accept' ? 'You’re connected.' : 'Request removed.' });
    } catch {
      showToast({ message: 'We couldn’t update this request. Please try again.' });
      await profileQuery.refetch();
    }
  };

  const removeConnection = async (): Promise<void> => {
    if (!profile) return;
    try {
      await removeMutation.mutateAsync(profile.id);
      setRemoveConfirmVisible(false);
      showToast({ message: 'Connection removed. Direct chat is now locked.' });
    } catch {
      showToast({ message: 'We couldn’t remove this connection. Please try again.' });
    }
  };

  const openDirectMessage = async (): Promise<void> => {
    if (!profile) return;
    try {
      const conversation = await directMessageMutation.mutateAsync(profile.id);
      router.push({
        pathname: '/chat/[threadId]',
        params: { threadId: conversation.conversationId },
      });
    } catch (error) {
      if (isApiClientError(error) && error.code === 'NOT_CONNECTED') {
        showToast({ message: 'Connect first to start a direct chat.' });
      } else {
        showToast({ message: 'We couldn’t start this chat. Please try again.' });
      }
    }
  };

  if (profileQuery.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader
          variant="stickyBar"
          title="Member profile"
          onBackPress={() => router.back()}
        />
        <View style={styles.loading}>
          <SkeletonLoader variant="card" count={3} accessibilityLabel="Loading member profile" />
        </View>
      </View>
    );
  }

  const unavailable =
    profileQuery.isError &&
    isApiClientError(profileQuery.error) &&
    (profileQuery.error.status === 403 || profileQuery.error.status === 404);

  if (!profile) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader
          variant="stickyBar"
          title="Member profile"
          onBackPress={() => router.back()}
        />
        {unavailable ? (
          <EmptyState
            title="User unavailable"
            message="This profile can’t be opened right now."
            iconName="person"
            carded={false}
            style={styles.unavailable}
            testID="user-unavailable"
          />
        ) : (
          <EmptyState
            title="Profile didn’t load"
            message={
              offline ? 'Reconnect to view this profile.' : 'Check your connection and try again.'
            }
            iconName="person"
            primaryActionLabel="Try again"
            onPrimaryAction={() => void profileQuery.refetch()}
            carded={false}
            style={styles.unavailable}
          />
        )}
      </View>
    );
  }

  const isLimited = profile.isLimited;
  const isBusy =
    createMutation.isPending ||
    directMessageMutation.isPending ||
    acceptMutation.isPending ||
    declineMutation.isPending ||
    removeMutation.isPending;
  const topRight =
    !isLimited && profile.id ? (
      <IconButton
        iconName="more_vert"
        accessibilityLabel={`Safety and connection options for ${profile.displayName}`}
        surface="neutral"
        onPress={() => setMenuVisible(true)}
        testID="profile-actions"
      />
    ) : undefined;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-PPL-01">
      <TopAppHeader
        variant="stickyBar"
        title="Member profile"
        onBackPress={() => router.back()}
        rightSlot={topRight}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: isLimited ? 32 : 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.hero, { backgroundColor: colors.background, borderRadius: radii['2xl'] }]}
        >
          <Avatar
            name={profile.displayName}
            uri={isLimited ? null : profile.avatarUrl}
            size={96}
            accessibilityLabel={`${profile.displayName}'s profile photo`}
          />
          <View style={styles.nameLine}>
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
            >
              {profile.displayName}
            </Text>
            {!isLimited && profile.emailVerified ? (
              <AppIcon name="verified" size={18} color={colors.primaryContainer} filled />
            ) : null}
          </View>
          {!isLimited ? (
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {profile.neighborhood?.name ? `${profile.neighborhood.name}, Pune` : 'Pune'}
            </Text>
          ) : null}
        </View>

        {isLimited ? (
          <View
            style={[
              styles.limitedCard,
              { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.xl },
            ]}
          >
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Limited profile
            </Text>
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Connect after sharing a Pune plan or community.
            </Text>
          </View>
        ) : (
          <>
            {profile.stats ? (
              <View
                style={[
                  styles.stats,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.xl },
                ]}
              >
                <Stat label="Attended" value={profile.stats.attendedCount} />
                <Stat label="Hosted" value={profile.stats.hostedCompletedCount} />
                <Stat label="Mutual plans" value={profile.mutualActivitiesCount} />
              </View>
            ) : null}

            {profile.bio ? (
              <ProfileSection title="About" colors={colors} fontsLoaded={fontsLoaded}>
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {profile.bio}
                </Text>
              </ProfileSection>
            ) : null}

            {profile.interests?.length ? (
              <ProfileSection
                title="Shared interests"
                caption={`${sharedInterestIds.size} ${sharedInterestIds.size === 1 ? 'interest' : 'interests'} in common`}
                colors={colors}
                fontsLoaded={fontsLoaded}
              >
                <View style={styles.chipWrap}>
                  {profile.interests.map((interest) => {
                    const isShared = sharedInterestIds.has(interest.id);
                    return (
                      <View
                        key={interest.id}
                        style={[
                          styles.interestChip,
                          {
                            backgroundColor: isShared
                              ? colors.secondaryContainer
                              : colors.surfaceContainerLow,
                            borderRadius: radii.full,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            getTextStyle('label-sm', fontsLoaded),
                            {
                              color: isShared
                                ? colors.onSecondaryContainer
                                : colors.onSurfaceVariant,
                            },
                          ]}
                        >
                          {interest.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </ProfileSection>
            ) : null}

            {sharedActivities.length > 0 ? (
              <ProfileSection title="Mutual activities" colors={colors} fontsLoaded={fontsLoaded}>
                <View style={styles.listGap}>
                  {sharedActivities.map((activity) => (
                    <View
                      key={activity.id}
                      style={[
                        styles.sharedRow,
                        { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
                      ]}
                    >
                      <View
                        style={[
                          styles.eventIcon,
                          {
                            backgroundColor: colors.surfaceContainerLowest,
                            borderRadius: radii.md,
                          },
                        ]}
                      >
                        <Text style={{ color: colors.primary }}>•</Text>
                      </View>
                      <View style={styles.sharedCopy}>
                        <Text
                          style={[
                            getTextStyle('label-md', fontsLoaded),
                            { color: colors.onSurface },
                          ]}
                          numberOfLines={2}
                        >
                          {activity.title}
                        </Text>
                        <Text
                          style={[
                            getTextStyle('body-sm', fontsLoaded),
                            { color: colors.onSurfaceVariant },
                          ]}
                        >
                          {activity.neighborhoodName} · {formatPlanDate(activity.startTime)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </ProfileSection>
            ) : profile.mutualActivitiesCount > 0 ? (
              <ProfileSection title="Mutual activities" colors={colors} fontsLoaded={fontsLoaded}>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {profile.mutualActivitiesCount} plans together
                </Text>
              </ProfileSection>
            ) : null}

            {sharedCommunities.length > 0 ? (
              <ProfileSection title="Shared communities" colors={colors} fontsLoaded={fontsLoaded}>
                <View style={styles.chipWrap}>
                  {sharedCommunities.map((community) => (
                    <PillBadge key={community.id} label={community.name} tone="neutral" />
                  ))}
                </View>
              </ProfileSection>
            ) : null}
          </>
        )}
      </ScrollView>

      {!isLimited ? (
        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: Math.max(insets.bottom, 12),
              backgroundColor: colors.surfaceContainerLowest,
              borderTopColor: colors.outlineVariant,
            },
          ]}
        >
          {profile.connectionState === 'CONNECTED' ? (
            <Button
              label="Message"
              iconName="chat_bubble"
              fullWidth
              loading={directMessageMutation.isPending}
              disabled={offline || isBusy}
              onPress={() => void openDirectMessage()}
              testID="profile-message"
            />
          ) : profile.connectionState === 'PENDING_RECEIVED' ? (
            <View style={styles.responseButtons}>
              <Button
                label="Decline"
                variant="secondary"
                disabled={offline || isBusy}
                onPress={() => void respondToRequest('decline')}
                style={styles.responseButton}
                testID="profile-decline-request"
              />
              <Button
                label="Accept connection"
                loading={acceptMutation.isPending}
                disabled={offline || isBusy}
                onPress={() => void respondToRequest('accept')}
                style={styles.responseButton}
                testID="profile-accept-request"
              />
            </View>
          ) : profile.connectionState === 'PENDING_SENT' ? (
            <Button
              label="Request sent"
              variant="secondary"
              disabled
              fullWidth
              testID="profile-request-sent"
            />
          ) : (
            <Button
              label={requestContext ? 'Connect' : 'Meet at a plan to connect'}
              iconName={requestContext ? 'groups' : undefined}
              disabled={offline || isBusy || !requestContext}
              fullWidth
              onPress={() => setNoteVisible(true)}
              testID="profile-connect"
            />
          )}
        </View>
      ) : null}

      <ConnectNoteModal
        visible={noteVisible}
        recipientName={profile.displayName}
        loading={createMutation.isPending}
        onClose={() => setNoteVisible(false)}
        onSubmit={(note) => void sendRequest(note)}
      />

      <BottomSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title="Profile options"
        testID="profile-options-sheet"
      >
        <View style={styles.menuItems}>
          {profile.connectionState === 'CONNECTED' ? (
            <Button
              label="Remove connection"
              variant="destructiveOutline"
              fullWidth
              onPress={() => {
                setMenuVisible(false);
                setRemoveConfirmVisible(true);
              }}
            />
          ) : null}
          <Button
            label="Block user"
            variant="secondary"
            fullWidth
            onPress={() => {
              setMenuVisible(false);
              setSafetyAction('block');
            }}
            testID="profile-block-action"
          />
          <Button
            label="Report user"
            variant="secondary"
            fullWidth
            onPress={() => {
              setMenuVisible(false);
              setSafetyAction('report');
            }}
            testID="profile-report-action"
          />
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={removeConfirmVisible}
        title="Remove connection?"
        message="This removes the connection for both people and locks your direct chat. Your existing messages may remain visible."
        confirmLabel="Remove connection"
        destructive
        loading={removeMutation.isPending}
        onCancel={() => setRemoveConfirmVisible(false)}
        onConfirm={() => void removeConnection()}
        testID="remove-connection-dialog"
      />

      <ConfirmDialog
        visible={safetyAction === 'block'}
        title="Block user?"
        message="This removes any connection, withdraws pending requests, hides this profile, and locks your direct chat."
        confirmLabel="Block user"
        cancelLabel="Cancel"
        destructive
        loading={blockMutation.isPending}
        onCancel={() => setSafetyAction(null)}
        onConfirm={() => {
          void blockMutation
            .mutateAsync(profile.id)
            .then(() => {
              setSafetyAction(null);
              showToast({ message: `${profile.displayName} was blocked.` });
              router.back();
            })
            .catch(() =>
              showToast({ message: 'We couldn’t block this person. Please try again.' }),
            );
        }}
        testID="block-user-dialog"
      />
      <ConfirmDialog
        visible={safetyAction === 'report'}
        title="Report user"
        message="You can add details and choose whether to block this person before submitting."
        confirmLabel="Continue to report"
        cancelLabel="Cancel"
        onCancel={() => setSafetyAction(null)}
        onConfirm={() => {
          setSafetyAction(null);
          router.push({
            pathname: '/safety/report',
            params: {
              targetType: 'USER',
              targetId: profile.id,
              targetLabel: profile.displayName,
              reportedUserId: profile.id,
            },
          } as unknown as Href);
        }}
        testID="report-user-dialog"
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurface }]}>
        {value}
      </Text>
      <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        {label}
      </Text>
    </View>
  );
}

function ProfileSection({
  title,
  caption,
  colors,
  fontsLoaded,
  children,
}: {
  title: string;
  caption?: string;
  colors: ReturnType<typeof useTheme>['colors'];
  fontsLoaded: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const { radii } = useTheme();
  return (
    <View
      style={[
        styles.section,
        { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.xl },
      ]}
    >
      <View style={styles.sectionHeading}>
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          {title}
        </Text>
        {caption ? (
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {caption}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { padding: 16, gap: 12 },
  unavailable: { flex: 1, justifyContent: 'center', padding: 24 },
  content: { padding: 16, gap: 14 },
  hero: { alignItems: 'center', padding: 24, gap: 8 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stats: { flexDirection: 'row', width: '100%', padding: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  section: { padding: 16, gap: 12 },
  sectionHeading: { gap: 3 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  interestChip: { paddingHorizontal: 12, paddingVertical: 7 },
  listGap: { gap: 8 },
  sharedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  eventIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  sharedCopy: { flex: 1, gap: 3 },
  limitedCard: { gap: 8, padding: 18 },
  bottomBar: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  responseButtons: { flexDirection: 'row', gap: 10 },
  responseButton: { flex: 1 },
  menuItems: { gap: 10, paddingBottom: 8 },
});
