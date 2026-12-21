import React, { useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  AppIcon,
  Avatar,
  Button,
  EmptyState,
  IconButton,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../../src/shared/components';
import {
  useConversationMembersQuery,
  useConversationSharedMediaQuery,
  useConversationSummaryQuery,
  useMuteConversationMutation,
} from '../../../src/features/messaging/hooks/useChatMessages';
import { useRemoveActivityParticipantMutation } from '../../../src/features/activities/hooks/useActivityDetail';
import { useRemoveCommunityMemberMutation } from '../../../src/features/communities/hooks/useCommunityManagement';
import { ActivityInvitesSheet } from '../../../src/features/activities/components/ActivityInvitesSheet';
import { CommunityAddMembersSheet } from '../../../src/features/communities/components/CommunityAddMembersSheet';
import {
  RemoveParticipantDialog,
  type ParticipantRemovalReason,
} from '../../../src/features/activities/components/RemoveParticipantDialog';
import { MuteDurationSheet } from '../../../src/features/messaging/components/MuteDurationSheet';
import { useAuthStore } from '../../../src/features/auth/store/authStore';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type DetailsTab = 'overview' | 'members' | 'media';
type MediaSubTab = 'photos' | 'links';

function firstParam(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function roleLabel(role: string): string {
  if (role === 'HOST') return 'Host';
  if (role === 'MODERATOR') return 'Moderator';
  return 'Member';
}

export default function ChatDetailsScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const params = useLocalSearchParams<{ threadId?: string | string[] }>();
  const conversationId = firstParam(params.threadId);
  const currentUserId = useAuthStore((state) => state.userMeta?.id ?? '');
  const [tab, setTab] = useState<DetailsTab>('overview');
  const [mediaTab, setMediaTab] = useState<MediaSubTab>('photos');
  const [memberSearch, setMemberSearch] = useState('');
  const [muteVisible, setMuteVisible] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [activityInviteVisible, setActivityInviteVisible] = useState(false);
  const [communityAddVisible, setCommunityAddVisible] = useState(false);
  const [removeActivityTarget, setRemoveActivityTarget] = useState<{
    userId: string;
    name: string;
  } | null>(null);

  const summaryQuery = useConversationSummaryQuery(conversationId);
  const membersQuery = useConversationMembersQuery(conversationId);
  const mediaQuery = useConversationSharedMediaQuery(conversationId);
  const muteMutation = useMuteConversationMutation(conversationId);

  const summary = summaryQuery.data;
  const activityId = summary?.activityMeta?.activityId ?? '';
  const communityId = summary?.communityMeta?.communityId ?? '';
  const removeActivityMemberMutation = useRemoveActivityParticipantMutation(activityId);
  const removeCommunityMemberMutation = useRemoveCommunityMemberMutation(communityId);
  const members = membersQuery.data?.items ?? [];
  const viewerMember = members.find((m) => m.userId === currentUserId);
  const isActivityHost = Boolean(
    summary?.type === 'ACTIVITY_GROUP' &&
      (viewerMember?.role === 'HOST' || summary?.activityMeta?.hostUserId === currentUserId),
  );
  const isCommunityAdmin = Boolean(
    summary?.type === 'COMMUNITY' && viewerMember?.role === 'HOST',
  );
  const photos = mediaQuery.data?.photos ?? [];
  const links = mediaQuery.data?.links ?? [];

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [memberSearch, members]);

  const title =
    summary?.communityMeta?.name ??
    summary?.activityMeta?.title ??
    summary?.peerUser?.displayName ??
    'Chat details';

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="chat-details-screen"
    >
      <TopAppHeader variant="stickyBar" title="Chat details" onBackPress={() => router.back()} />

      <View style={styles.tabWrap}>
        <SegmentedTabPills
          items={[
            { key: 'overview', label: 'Details' },
            { key: 'members', label: `Members (${members.length})` },
            { key: 'media', label: `Media (${photos.length + links.length})` },
          ]}
          selectedKey={tab}
          onSelect={(next) => setTab(next as DetailsTab)}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {summaryQuery.isPending ? (
          <SkeletonLoader variant="card" count={3} />
        ) : !summary ? (
          <EmptyState
            title="Chat details unavailable"
            message="Unable to load conversation info right now."
            iconName="info"
          />
        ) : tab === 'overview' ? (
          <View style={styles.sectionStack}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
                {title}
              </Text>
              {summary.activityMeta?.venueName ? (
                <View style={styles.metaRow}>
                  <AppIcon name="place" size={16} color={colors.secondary} />
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {summary.activityMeta.venueName}
                    {summary.activityMeta.joinedCount !== undefined &&
                    summary.activityMeta.maxParticipants !== undefined
                      ? ` · ${summary.activityMeta.joinedCount}/${summary.activityMeta.maxParticipants} going`
                      : ''}
                  </Text>
                </View>
              ) : null}
              {summary.activityMeta?.description ? (
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {summary.activityMeta.description}
                </Text>
              ) : summary.communityMeta?.description ? (
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {summary.communityMeta.description}
                </Text>
              ) : null}
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {summary.type === 'COMMUNITY'
                  ? 'Open community discussion for members in Pune.'
                  : summary.type === 'ACTIVITY_GROUP'
                    ? 'Coordinate arrival landmarks and schedule updates.'
                    : 'Direct conversation between connected members.'}
              </Text>
              <View style={styles.heroActions}>
                {summary.activityMeta?.activityId ? (
                  <Button
                    label="Open plan"
                    variant="secondary"
                    compact
                    onPress={() =>
                      router.push(`/activities/${summary.activityMeta?.activityId}` as Href)
                    }
                  />
                ) : null}
                {summary.communityMeta?.communityId ? (
                  <Button
                    label="Open community"
                    variant="secondary"
                    compact
                    onPress={() =>
                      router.push(`/communities/${summary.communityMeta?.communityId}` as Href)
                    }
                  />
                ) : null}
                <Button
                  label={summary.isMuted ? 'Notifications muted' : 'Mute notifications'}
                  variant="tertiary"
                  compact
                  onPress={() => setMuteVisible(true)}
                />
              </View>
            </View>

            <View
              style={[
                styles.previewCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Shared media
                </Text>
                <Pressable onPress={() => setTab('media')}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                    See all
                  </Text>
                </Pressable>
              </View>
              {photos.length === 0 ? (
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  No photos shared yet.
                </Text>
              ) : (
                <View style={styles.previewStrip}>
                  {photos.slice(0, 4).map((photo) => (
                    <Pressable
                      key={photo.messageId}
                      onPress={() => setPreviewPhotoUrl(photo.attachmentUrl)}
                    >
                      <Image
                        source={{ uri: photo.attachmentUrl }}
                        style={[styles.stripThumb, { borderRadius: radii.md }]}
                        contentFit="cover"
                      />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View
              style={[
                styles.previewCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Members ({members.length})
                </Text>
                <Pressable onPress={() => setTab('members')}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                    View all
                  </Text>
                </Pressable>
              </View>
              {members.slice(0, 4).map((member) => (
                <Pressable
                  key={member.userId}
                  onPress={() => router.push(`/people/${member.userId}` as Href)}
                  style={styles.memberRow}
                >
                  <Avatar name={member.displayName} uri={member.avatarUrl} size={36} />
                  <Text
                    style={[
                      getTextStyle('body-md', fontsLoaded),
                      { color: colors.onSurface, flex: 1 },
                    ]}
                  >
                    {member.displayName}
                  </Text>
                  <Text
                    style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {roleLabel(member.role)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : tab === 'members' ? (
          <View style={styles.sectionStack}>
            <SearchBar
              value={memberSearch}
              onChangeText={setMemberSearch}
              placeholder="Search members..."
            />
            {isActivityHost ? (
              <Button
                label="Add or invite members"
                iconName="person_add"
                variant="secondary"
                compact
                onPress={() => setActivityInviteVisible(true)}
                testID="chat-details-add-activity-members"
              />
            ) : isCommunityAdmin ? (
              <Button
                label="Add community members"
                iconName="person_add"
                variant="secondary"
                compact
                onPress={() => setCommunityAddVisible(true)}
                testID="chat-details-add-community-members"
              />
            ) : null}
            {membersQuery.isPending ? (
              <SkeletonLoader variant="listRow" count={5} />
            ) : filteredMembers.length === 0 ? (
              <EmptyState
                title="No members match"
                message="Try clearing your search filter."
                iconName="groups"
              />
            ) : (
              filteredMembers.map((member) => (
                <Pressable
                  key={member.userId}
                  onPress={() => router.push(`/people/${member.userId}` as Href)}
                  style={[
                    styles.memberCardRow,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.lg,
                    },
                  ]}
                >
                  <Avatar name={member.displayName} uri={member.avatarUrl} size={44} />
                  <View style={styles.memberMeta}>
                    <Text
                      style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
                    >
                      {member.displayName}
                    </Text>
                    <Text
                      style={[
                        getTextStyle('label-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      {roleLabel(member.role)}
                    </Text>
                  </View>
                  {isActivityHost && member.userId !== currentUserId ? (
                    <IconButton
                      iconName="person_remove"
                      accessibilityLabel={`Remove ${member.displayName}`}
                      size="compact"
                      surface="neutral"
                      onPress={() =>
                        setRemoveActivityTarget({ userId: member.userId, name: member.displayName })
                      }
                      testID={`chat-details-remove-${member.userId}`}
                    />
                  ) : isCommunityAdmin && member.userId !== currentUserId ? (
                    <IconButton
                      iconName="person_remove"
                      accessibilityLabel={`Remove ${member.displayName}`}
                      size="compact"
                      surface="neutral"
                      onPress={() =>
                        void removeCommunityMemberMutation
                          .mutateAsync(member.userId)
                          .then(() => {
                            showToast({ message: `${member.displayName} removed from group.` });
                            void membersQuery.refetch();
                          })
                          .catch(() => showToast({ message: 'Could not remove this member.' }))
                      }
                      testID={`chat-details-remove-${member.userId}`}
                    />
                  ) : (
                    <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
                  )}
                </Pressable>
              ))
            )}
          </View>
        ) : (
          <View style={styles.sectionStack}>
            <SegmentedTabPills
              items={[
                { key: 'photos', label: `Photos (${photos.length})` },
                { key: 'links', label: `Links (${links.length})` },
              ]}
              selectedKey={mediaTab}
              onSelect={(next) => setMediaTab(next as MediaSubTab)}
            />
            {mediaQuery.isPending ? (
              <SkeletonLoader variant="card" count={3} />
            ) : mediaTab === 'photos' ? (
              photos.length === 0 ? (
                <EmptyState
                  title="No shared photos"
                  message="Photos sent in this chat will appear here."
                  iconName="photo_library"
                />
              ) : (
                <View style={styles.photoGrid}>
                  {photos.map((photo) => (
                    <Pressable
                      key={photo.messageId}
                      onPress={() => setPreviewPhotoUrl(photo.attachmentUrl)}
                      style={styles.gridItem}
                    >
                      <Image
                        source={{ uri: photo.attachmentUrl }}
                        style={[styles.gridImage, { borderRadius: radii.md }]}
                        contentFit="cover"
                      />
                    </Pressable>
                  ))}
                </View>
              )
            ) : links.length === 0 ? (
              <EmptyState
                title="No shared links"
                message="Links shared in messages will be collected here."
                iconName="link"
              />
            ) : (
              links.map((item) => (
                <Pressable
                  key={item.messageId}
                  onPress={() => {
                    void Linking.openURL(item.url).catch(() =>
                      showToast({ message: 'Could not open this link.' }),
                    );
                  }}
                  style={[
                    styles.linkRow,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.lg,
                    },
                  ]}
                >
                  <AppIcon name="open_in_new" size={18} color={colors.primary} />
                  <View style={styles.memberMeta}>
                    <Text
                      style={[getTextStyle('title-sm', fontsLoaded), { color: colors.primary }]}
                      numberOfLines={1}
                    >
                      {item.url}
                    </Text>
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                      numberOfLines={2}
                    >
                      {item.senderName ? `${item.senderName}: ` : ''}
                      {item.body}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        )}
      </ScrollView>

      <MuteDurationSheet
        visible={muteVisible}
        muted={Boolean(summary?.isMuted)}
        loading={muteMutation.isPending}
        onClose={() => setMuteVisible(false)}
        onSelect={async (duration) => {
          await muteMutation.mutateAsync(duration);
          setMuteVisible(false);
          showToast({
            message:
              duration === 'UNMUTE' ? 'Notifications turned back on.' : 'Conversation muted.',
          });
        }}
      />

      <Modal
        visible={previewPhotoUrl !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreviewPhotoUrl(null)}
      >
        <View style={[styles.previewBackdrop, { backgroundColor: colors.scrimModal }]}>
          <View style={styles.previewTop}>
            <IconButton
              iconName="close"
              accessibilityLabel="Close photo"
              surface="neutral"
              onPress={() => setPreviewPhotoUrl(null)}
            />
          </View>
          {previewPhotoUrl ? (
            <Image
              source={{ uri: previewPhotoUrl }}
              style={styles.fullPhoto}
              contentFit="contain"
            />
          ) : null}
        </View>
      </Modal>

      {isActivityHost && activityId ? (
        <>
          <ActivityInvitesSheet
            visible={activityInviteVisible}
            activityId={activityId}
            activityTitle={title}
            existingMemberIds={members.map((m) => m.userId)}
            onClose={() => {
              setActivityInviteVisible(false);
              void membersQuery.refetch();
            }}
          />
          <RemoveParticipantDialog
            visible={removeActivityTarget !== null}
            participantName={removeActivityTarget?.name ?? 'this participant'}
            loading={removeActivityMemberMutation.isPending}
            onClose={() => setRemoveActivityTarget(null)}
            onConfirm={async (reason: ParticipantRemovalReason) => {
              if (!removeActivityTarget) return;
              try {
                await removeActivityMemberMutation.mutateAsync({
                  userId: removeActivityTarget.userId,
                  reason,
                });
                showToast({ message: `${removeActivityTarget.name} removed from activity.` });
                setRemoveActivityTarget(null);
                void membersQuery.refetch();
              } catch {
                showToast({ message: 'Could not remove participant right now.' });
              }
            }}
          />
        </>
      ) : null}

      {isCommunityAdmin && communityId ? (
        <CommunityAddMembersSheet
          visible={communityAddVisible}
          communityId={communityId}
          communityName={title}
          isFull={
            Boolean(
              summary?.communityMeta?.maxMembers &&
                (summary?.communityMeta?.memberCount ?? 0) >= summary.communityMeta.maxMembers,
            )
          }
          onClose={() => {
            setCommunityAddVisible(false);
            void membersQuery.refetch();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 16 },
  sectionStack: { gap: 12 },
  heroCard: { borderWidth: 1, padding: 16, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  previewCard: { borderWidth: 1, padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewStrip: { flexDirection: 'row', gap: 8 },
  stripThumb: { width: 68, height: 68 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  memberCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 12,
  },
  memberMeta: { flex: 1, minWidth: 0, gap: 2 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridItem: { width: '31.5%', aspectRatio: 1 },
  gridImage: { width: '100%', height: '100%' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 12,
  },
  previewBackdrop: { flex: 1, paddingTop: 48, paddingHorizontal: 16, paddingBottom: 32 },
  previewTop: { alignItems: 'flex-end' },
  fullPhoto: { flex: 1, width: '100%' },
});
