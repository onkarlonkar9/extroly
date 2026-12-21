import React, { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  useCommunityActivitiesQuery,
  useCommunityDetailQuery,
  useCommunityMembersQuery,
  useToggleCommunityMembershipMutation,
} from '../../src/features/communities/hooks/useCommunities';
import {
  useMyCommunityInvitesQuery,
  useRemoveCommunityMemberMutation,
  useRespondCommunityInviteMutation,
} from '../../src/features/communities/hooks/useCommunityManagement';
import { CommunityAddMembersSheet } from '../../src/features/communities/components/CommunityAddMembersSheet';
import type { CommunityMemberDto } from '../../src/features/communities/api/communitiesApi';
import {
  useAddPostCommentMutation,
  useCommunityJoinRequestsQuery,
  useCommunityPostsQuery,
  useCreateCommunityInviteMutation,
  useCreateCommunityPostMutation,
  useOpenCommunityChatMutation,
  usePostCommentsQuery,
  useReviewCommunityJoinRequestMutation,
  useSubmitCommunityJoinRequestMutation,
  useTogglePostLikeMutation,
  useUpdateCommunityMemberRoleMutation,
} from '../../src/features/social/hooks/usePhase23';
import type { CommunitySummary } from '../../src/shared/models/activity';
import { resolveCategoryCoverIllustration } from '../../src/shared/assets/illustrations';
import {
  ActivityCard,
  AppIcon,
  Avatar,
  BottomSheet,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PillBadge,
  SegmentedTabPills,
  SkeletonLoader,
  TextInputField,
} from '../../src/shared/components';
import { EditorialIllustration } from '../../src/shared/components/EditorialIllustration';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

type CommunityDetailTab = 'plans' | 'posts' | 'members' | 'rules';

const DETAIL_TABS = [
  { key: 'plans', label: 'Plans' },
  { key: 'posts', label: 'Posts' },
  { key: 'members', label: 'Members' },
  { key: 'rules', label: 'Rules' },
] as const;

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function formatShortDate(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function MemberRow({
  member,
  isAdminViewer,
  onPress,
  onManage,
}: {
  member: CommunityMemberDto;
  isAdminViewer: boolean;
  onPress: () => void;
  onManage?: () => void;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${member.displayName}${member.role === 'ADMIN' ? ', community admin' : ''}${member.neighborhood ? `, ${member.neighborhood.name}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.memberRow,
        {
          borderRadius: radii.xl,
          borderColor: colors.outlineVariant,
          backgroundColor: pressed ? colors.surfaceContainerLow : colors.surfaceContainerLowest,
        },
      ]}
      testID={`community-member-${member.userId}`}
    >
      <Avatar name={member.displayName} uri={member.avatarUrl} size={44} />
      <View style={styles.memberCopy}>
        <Text
          numberOfLines={1}
          style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
        >
          {member.displayName}
          {member.isViewer ? ' · You' : ''}
        </Text>
        <Text
          numberOfLines={1}
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
        >
          {member.neighborhood?.name ?? 'Pune'}
        </Text>
      </View>
      {member.role !== 'MEMBER' ? (
        <View
          style={[
            styles.adminPill,
            { borderRadius: radii.full, backgroundColor: colors.secondaryContainer },
          ]}
        >
          <Text
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}
          >
            {member.role === 'ADMIN' ? 'Admin' : 'Moderator'}
          </Text>
        </View>
      ) : null}
      {isAdminViewer && !member.isViewer && onManage ? (
        <IconButton
          iconName="more_vert"
          size="compact"
          accessibilityLabel={`Manage ${member.displayName}`}
          surface="neutral"
          onPress={onManage}
        />
      ) : (
        <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
      )}
    </Pressable>
  );
}

export default function CommunityDetailScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const showToast = useToastStore((state) => state.showToast);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const communityId = firstParam(params.id);
  const isOffline = useNetworkStore(selectIsOffline);
  const detailQuery = useCommunityDetailQuery(communityId);
  const [tab, setTab] = useState<CommunityDetailTab>('plans');
  const [menuVisible, setMenuVisible] = useState(false);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const [requestSheetVisible, setRequestSheetVisible] = useState(false);
  const [requestsReviewVisible, setRequestsReviewVisible] = useState(false);
  const [requestIntroNote, setRequestIntroNote] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [managedMember, setManagedMember] = useState<CommunityMemberDto | null>(null);
  const [addMembersVisible, setAddMembersVisible] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const membershipMutation = useToggleCommunityMembershipMutation();
  const activitiesQuery = useCommunityActivitiesQuery(communityId, tab === 'plans');
  const postsQuery = useCommunityPostsQuery(communityId, tab === 'posts');
  const membersQuery = useCommunityMembersQuery(communityId, tab === 'members');
  const createPostMutation = useCreateCommunityPostMutation(communityId);
  const toggleLikeMutation = useTogglePostLikeMutation(communityId);
  const postCommentsQuery = usePostCommentsQuery(communityId, activePostId);
  const addCommentMutation = useAddPostCommentMutation(communityId, activePostId ?? '');
  const openChatMutation = useOpenCommunityChatMutation();
  const inviteMutation = useCreateCommunityInviteMutation(communityId);
  const submitJoinReqMutation = useSubmitCommunityJoinRequestMutation(communityId);
  const joinRequestsQuery = useCommunityJoinRequestsQuery(communityId, requestsReviewVisible);
  const reviewJoinReqMutation = useReviewCommunityJoinRequestMutation(communityId);
  const updateRoleMutation = useUpdateCommunityMemberRoleMutation(communityId);
  const removeMemberMutation = useRemoveCommunityMemberMutation(communityId);
  const myInvitesQuery = useMyCommunityInvitesQuery(Boolean(detailQuery.data?.hasPendingInvite));
  const respondInviteMutation = useRespondCommunityInviteMutation();

  const detail = detailQuery.data;
  const community = useMemo<CommunitySummary | undefined>(
    () =>
      detail
        ? {
            id: detail.id,
            slug: detail.slug,
            name: detail.name,
            description: detail.description,
            categorySlug: detail.category.slug,
            categoryName: detail.category.name,
            categoryIconName: detail.category.iconName,
            neighborhoodName: detail.neighborhood?.name ?? null,
            coverUrl: detail.coverUrl,
            memberCount: detail.memberCount,
            isJoined: detail.isJoined,
          }
        : undefined,
    [detail],
  );
  const activities = activitiesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const posts = postsQuery.data ?? [];
  const members = membersQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const isAdminViewer = detail?.viewerRole === 'ADMIN';
  const remoteCover = Boolean(
    detail?.coverUrl && /^https?:\/\//i.test(detail.coverUrl) && !coverFailed,
  );
  const coverIllustration = resolveCategoryCoverIllustration(detail?.category.slug);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/communities' as Href);
  };

  const openMemberProfile = (member: CommunityMemberDto) => {
    router.push({
      pathname: '/people/[userId]',
      params: { userId: member.userId, sourceCommunityId: communityId },
    } as unknown as Href);
  };

  const reportCommunity = () => {
    setMenuVisible(false);
    router.push({
      pathname: '/safety/report',
      params: {
        targetType: 'COMMUNITY',
        targetId: communityId,
        targetLabel: detail?.name ?? 'community',
      },
    } as unknown as Href);
  };

  const handleOpenChat = async () => {
    try {
      const result = await openChatMutation.mutateAsync(communityId);
      router.push(`/chat/${result.conversationId}` as Href);
    } catch {
      showToast({ message: 'Could not open community chat right now.' });
    }
  };

  const handleShareInvite = async () => {
    try {
      const invite = await inviteMutation.mutateAsync();
      await Share.share({
        message: `Join our "${detail?.name ?? 'Pune community'}" circle on EXTROLY! Code: ${invite.code}`,
      });
    } catch {
      showToast({ message: 'Could not create community invite.' });
    }
  };

  const handleCreatePost = async () => {
    if (postBody.trim().length < 2) {
      showToast({ message: 'Write a short update first.' });
      return;
    }
    try {
      await createPostMutation.mutateAsync({
        title: postTitle.trim() || undefined,
        body: postBody.trim(),
      });
      setPostTitle('');
      setPostBody('');
      showToast({ message: 'Post published to community.' });
    } catch {
      showToast({ message: 'Could not publish your post.' });
    }
  };

  const handleAddComment = async () => {
    if (!activePostId || commentText.trim().length < 1) return;
    try {
      await addCommentMutation.mutateAsync({ body: commentText.trim() });
      setCommentText('');
    } catch {
      showToast({ message: 'Could not post comment.' });
    }
  };

  const handleSubmitJoinRequest = async () => {
    try {
      const res = await submitJoinReqMutation.mutateAsync(requestIntroNote);
      setRequestSheetVisible(false);
      setRequestIntroNote('');
      showToast({
        message:
          res.outcome === 'JOINED'
            ? `Welcome to ${detail?.name ?? 'the community'}!`
            : 'Join request sent to community admins.',
      });
    } catch {
      showToast({ message: 'Could not submit join request.' });
    }
  };

  if (!detail && detailQuery.isLoading) {
    return (
      <View style={[styles.loadingPage, { backgroundColor: colors.background }]}>
        <View style={styles.loadingCover}>
          <EditorialIllustration name="hero_communities" height={210} borderRadius={0} />
        </View>
        <View style={styles.loadingContent}>
          <SkeletonLoader variant="card" count={3} testID="community-detail-skeleton" />
        </View>
      </View>
    );
  }

  if (!detail || !community) {
    return (
      <View style={[styles.errorPage, { backgroundColor: colors.background }]}>
        <View style={[styles.errorBack, { paddingTop: insets.top + 8 }]}>
          <IconButton iconName="arrow_back" accessibilityLabel="Back" onPress={goBack} />
        </View>
        <EmptyState
          title={isOffline ? 'Community unavailable offline' : 'Community could not load'}
          message={
            isOffline
              ? 'Reconnect to open this community. Saved details will appear here.'
              : 'This community may have closed, or the connection failed.'
          }
          illustration={isOffline ? 'empty_offline' : 'empty_search'}
          primaryActionLabel="Retry"
          onPrimaryAction={() => void detailQuery.refetch()}
          testID="community-detail-error"
        />
      </View>
    );
  }

  const renderPlans = () => {
    if (activitiesQuery.isLoading && activities.length === 0) {
      return <SkeletonLoader variant="card" count={3} testID="community-plans-skeleton" />;
    }
    if (activitiesQuery.isError && activities.length === 0) {
      return (
        <EmptyState
          title={isOffline ? 'Plans are offline' : 'Plans could not load'}
          message="Try again to load upcoming plans in this community."
          illustration={isOffline ? 'empty_offline' : 'empty_search'}
          primaryActionLabel="Retry"
          onPrimaryAction={() => void activitiesQuery.refetch()}
          testID="community-plans-error"
        />
      );
    }
    if (activities.length === 0) {
      return (
        <EmptyState
          title="No upcoming plans yet"
          message="When an admin links a plan to this circle, it will show up here."
          illustration="empty_search"
          testID="community-plans-empty"
        />
      );
    }
    return (
      <View style={styles.cardList}>
        {activities.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            variant="ExploreResultCard"
            onPress={() => router.push(`/activities/${activity.id}` as Href)}
            style={styles.activityCard}
            testID={`community-plan-${activity.id}`}
          />
        ))}
        {activitiesQuery.hasNextPage ? (
          <Button
            label={activitiesQuery.isFetchingNextPage ? 'Loading plans' : 'Load more plans'}
            variant="secondary"
            loading={activitiesQuery.isFetchingNextPage}
            onPress={() => void activitiesQuery.fetchNextPage()}
            style={styles.loadMore}
          />
        ) : null}
      </View>
    );
  };

  const renderPosts = () => (
    <View style={styles.tabContent} testID="community-posts-tab">
      {detail.isJoined ? (
        <View
          style={[
            styles.composerCard,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <TextInputField
            label="Post to circle"
            placeholder="Topic title (optional)"
            value={postTitle}
            onChangeText={setPostTitle}
            maxLength={120}
            testID="community-post-title"
          />
          <TextInputField
            label="Update"
            placeholder="Share an upcoming hangout tip, gear question, or recap..."
            value={postBody}
            onChangeText={setPostBody}
            multiline
            maxLength={1200}
            testID="community-post-body"
          />
          <Button
            label="Publish post"
            iconName="send"
            compact
            loading={createPostMutation.isPending}
            onPress={() => void handleCreatePost()}
            testID="community-post-submit"
          />
        </View>
      ) : null}

      {postsQuery.isLoading ? (
        <SkeletonLoader variant="card" count={3} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No discussions yet"
          message={
            detail.isJoined
              ? 'Be the first to share a post with this Pune circle.'
              : 'Join this community to post updates and join discussions.'
          }
          iconName="forum"
        />
      ) : (
        <View style={styles.cardList}>
          {posts.map((post) => (
            <View
              key={post.id}
              style={[
                styles.postCard,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID={`community-post-${post.id}`}
            >
              <View style={styles.postHeader}>
                <Avatar name={post.authorName} uri={post.authorAvatarUrl} size={36} />
                <View style={styles.memberCopy}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    {post.authorName}
                  </Text>
                  <Text
                    style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {formatShortDate(post.createdAt)}
                  </Text>
                </View>
                {post.isPinned ? <PillBadge label="Pinned" tone="secondary" /> : null}
              </View>
              {post.title ? (
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  {post.title}
                </Text>
              ) : null}
              <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                {post.body}
              </Text>
              <View style={styles.postActions}>
                <Pressable
                  onPress={() => toggleLikeMutation.mutate(post.id)}
                  style={styles.postActionBtn}
                  testID={`community-post-like-${post.id}`}
                >
                  <AppIcon
                    name="favorite"
                    size={18}
                    filled={post.viewerHasLiked}
                    color={post.viewerHasLiked ? colors.error : colors.onSurfaceVariant}
                  />
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      { color: post.viewerHasLiked ? colors.error : colors.onSurfaceVariant },
                    ]}
                  >
                    {post.likesCount}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setActivePostId(post.id)}
                  style={styles.postActionBtn}
                  testID={`community-post-comments-${post.id}`}
                >
                  <AppIcon name="chat_bubble_outline" size={18} color={colors.onSurfaceVariant} />
                  <Text
                    style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {post.commentsCount} {post.commentsCount === 1 ? 'comment' : 'comments'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const renderMembers = () => {
    if (membersQuery.isLoading && members.length === 0) {
      return <SkeletonLoader variant="card" count={4} testID="community-members-skeleton" />;
    }
    if (membersQuery.isError && members.length === 0) {
      return (
        <EmptyState
          title={isOffline ? 'Members are offline' : 'Members could not load'}
          message="Try again to load this community’s roster."
          illustration={isOffline ? 'empty_offline' : 'empty_search'}
          primaryActionLabel="Retry"
          onPrimaryAction={() => void membersQuery.refetch()}
          testID="community-members-error"
        />
      );
    }
    return (
      <View style={styles.cardList}>
        {members.map((member) => (
          <MemberRow
            key={member.userId}
            member={member}
            isAdminViewer={isAdminViewer}
            onPress={() => openMemberProfile(member)}
            onManage={() => setManagedMember(member)}
          />
        ))}
        {members.length === 0 ? (
          <EmptyState
            title="The roster is quiet"
            message="Join this community to be part of its member circle."
            illustration="empty_search"
            testID="community-members-empty"
          />
        ) : null}
        {membersQuery.hasNextPage ? (
          <Button
            label={membersQuery.isFetchingNextPage ? 'Loading members' : 'Load more members'}
            variant="secondary"
            loading={membersQuery.isFetchingNextPage}
            onPress={() => void membersQuery.fetchNextPage()}
            style={styles.loadMore}
          />
        ) : null}
      </View>
    );
  };

  const rules = detail.rulesText
    .split(/\r?\n+/)
    .map((rule) => rule.trim().replace(/^(?:[-*•]|\d+[.)])\s*/, ''))
    .filter(Boolean);

  const pendingRequestState = detail.viewerRequestStatus === 'PENDING';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-COM-02">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(28, insets.bottom + 16) }}
      >
        <View
          style={[styles.cover, { backgroundColor: colors.secondaryContainer }]}
          testID="community-cover"
        >
          {remoteCover ? (
            <Image
              source={{ uri: detail.coverUrl }}
              contentFit="cover"
              cachePolicy="memory-disk"
              onError={() => setCoverFailed(true)}
              style={StyleSheet.absoluteFill}
              accessibilityLabel={`${detail.category.name} community cover`}
            />
          ) : (
            <EditorialIllustration
              name={coverIllustration.key}
              width="100%"
              height={210}
              borderRadius={0}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimHero }]} />
          <View style={[styles.coverControls, { paddingTop: insets.top + 10 }]}>
            <IconButton
              iconName="arrow_back"
              accessibilityLabel="Back"
              surface="neutral"
              onPress={goBack}
              testID="community-detail-back"
            />
            <IconButton
              iconName="more_vert"
              accessibilityLabel="Community options"
              surface="neutral"
              onPress={() => setMenuVisible(true)}
              testID="community-overflow"
            />
          </View>
          <View style={styles.coverCaption}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onPrimary }]}>
              PUNE COMMUNITY
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.detailSheet,
            {
              marginTop: -25,
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
              backgroundColor: colors.surfaceContainerLowest,
            },
          ]}
        >
          <View style={styles.detailContent}>
            <View style={styles.communityHeading}>
              <View style={styles.inlinePills}>
                <View
                  style={[
                    styles.categoryBadge,
                    { borderRadius: radii.full, backgroundColor: colors.secondaryContainer },
                  ]}
                >
                  <AppIcon name="groups" size={15} color={colors.onSecondaryContainer} />
                  <Text
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: colors.onSecondaryContainer },
                    ]}
                  >
                    {detail.category.name}
                  </Text>
                </View>
                <PillBadge
                  label={
                    detail.visibility === 'CLOSE_FRIENDS'
                      ? 'Close Friends'
                      : detail.visibility === 'PRIVATE'
                        ? 'Private'
                        : 'Public'
                  }
                  tone={detail.visibility === 'PUBLIC' || !detail.visibility ? 'primary' : 'neutral'}
                  iconName={
                    detail.visibility === 'CLOSE_FRIENDS'
                      ? 'favorite'
                      : detail.visibility === 'PRIVATE'
                        ? 'lock'
                        : 'public'
                  }
                />
                {detail.isFull ? <PillBadge label="Group Full" tone="warning" /> : null}
                {detail.isOpenForJoining === false ? (
                  <PillBadge label="Membership closed" tone="neutral" />
                ) : null}
              </View>
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onSurface }]}
              >
                {detail.name}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {`${detail.neighborhood?.name ?? 'Pune'} · ${
                  detail.maxMembers
                    ? `${detail.memberCount}/${detail.maxMembers} members`
                    : `${detail.memberCount} members`
                }`}
              </Text>
              {detail.description ? (
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {detail.description}
                </Text>
              ) : null}
            </View>

            <Pressable
              accessible
              accessibilityRole={detail.adminSummary.members[0] ? 'button' : undefined}
              accessibilityLabel={
                detail.adminSummary.members[0]
                  ? `View ${detail.adminSummary.members[0].displayName}'s profile`
                  : undefined
              }
              disabled={!detail.adminSummary.members[0]}
              onPress={() => {
                const admin = detail.adminSummary.members[0];
                if (!admin) return;
                router.push({
                  pathname: '/people/[userId]',
                  params: { userId: admin.userId, sourceCommunityId: communityId },
                } as Href);
              }}
              style={[
                styles.adminCard,
                { borderRadius: radii.xl, backgroundColor: colors.surfaceContainerLow },
              ]}
              testID="community-admin-summary"
            >
              <View style={styles.adminIcon}>
                <AppIcon name="verified" size={18} color={colors.primary} />
              </View>
              <View style={styles.adminCopy}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Community hosts
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {detail.adminSummary.count > 0
                    ? detail.adminSummary.members.map((admin) => admin.displayName).join(', ')
                    : 'Pune community team'}
                </Text>
              </View>
              {detail.adminSummary.members[0] ? (
                <Avatar
                  name={detail.adminSummary.members[0].displayName}
                  uri={detail.adminSummary.members[0].avatarUrl}
                  size={44}
                />
              ) : null}
            </Pressable>

            <View style={styles.primaryActions}>
              {detail.hasPendingInvite && !detail.isJoined ? (
                <View
                  style={[
                    styles.adminCard,
                    { borderRadius: radii.xl, backgroundColor: colors.secondaryContainer },
                  ]}
                >
                  <AppIcon name="mail" size={18} color={colors.onSecondaryContainer} />
                  <View style={styles.adminCopy}>
                    <Text
                      style={[
                        getTextStyle('label-md', fontsLoaded),
                        { color: colors.onSecondaryContainer },
                      ]}
                    >
                      You were invited to join this circle
                    </Text>
                  </View>
                  {(() => {
                    const matchedInvite = (myInvitesQuery.data ?? []).find(
                      (inv) => inv.communityId === communityId,
                    );
                    if (!matchedInvite) return null;
                    return (
                      <Button
                        label="Accept"
                        compact
                        loading={respondInviteMutation.isPending}
                        onPress={() =>
                          void respondInviteMutation
                            .mutateAsync({
                              inviteId: matchedInvite.id,
                              input: { decision: 'ACCEPTED' },
                            })
                            .then(() => showToast({ message: `Welcome to ${detail.name}!` }))
                            .catch(() => showToast({ message: 'Could not accept invitation.' }))
                        }
                      />
                    );
                  })()}
                </View>
              ) : null}
              <Button
                label={
                  membershipMutation.isPending &&
                  membershipMutation.variables?.community.id === community.id
                    ? 'Updating membership'
                    : detail.isJoined
                      ? 'Joined · Alerts On'
                      : detail.isFull
                        ? 'Group Full'
                        : detail.isOpenForJoining === false
                          ? 'Membership closed'
                          : detail.joinPolicy === 'OPEN' &&
                              detail.visibility !== 'PRIVATE' &&
                              detail.visibility !== 'CLOSE_FRIENDS'
                            ? 'Join community'
                            : pendingRequestState
                              ? 'Join request pending'
                              : 'Request to join'
                }
                variant={
                  detail.isJoined || pendingRequestState || detail.isFull || detail.isOpenForJoining === false
                    ? 'secondary'
                    : 'primary'
                }
                fullWidth
                loading={
                  membershipMutation.isPending &&
                  membershipMutation.variables?.community.id === community.id
                }
                disabled={
                  !detail.isJoined &&
                  (pendingRequestState || Boolean(detail.isFull) || detail.isOpenForJoining === false)
                }
                onPress={() => {
                  if (detail.isJoined) setLeaveVisible(true);
                  else if (
                    detail.joinPolicy === 'OPEN' &&
                    detail.visibility !== 'PRIVATE' &&
                    detail.visibility !== 'CLOSE_FRIENDS'
                  ) {
                    membershipMutation.mutate({ community, targetJoined: true });
                  } else {
                    setRequestSheetVisible(true);
                  }
                }}
                testID="community-membership-button"
              />

              {detail.isJoined ? (
                <View style={styles.quickActionRow}>
                  <Button
                    label="Open Community Chat"
                    iconName="chat"
                    variant="secondary"
                    loading={openChatMutation.isPending}
                    onPress={() => void handleOpenChat()}
                    style={styles.flexBtn}
                    testID="community-open-chat"
                  />
                  {isAdminViewer ? (
                    <Button
                      label="Add"
                      iconName="person_add"
                      variant="secondary"
                      onPress={() => setAddMembersVisible(true)}
                      testID="community-add-members-btn"
                    />
                  ) : null}
                  <Button
                    label="Invite"
                    iconName="share"
                    variant="tertiary"
                    loading={inviteMutation.isPending}
                    onPress={() => void handleShareInvite()}
                    testID="community-invite-btn"
                  />
                </View>
              ) : null}

              {isAdminViewer && (detail.pendingRequestsCount ?? 0) > 0 ? (
                <Button
                  label={`Review ${detail.pendingRequestsCount} pending join request${detail.pendingRequestsCount === 1 ? '' : 's'}`}
                  iconName="how_to_reg"
                  variant="secondary"
                  fullWidth
                  onPress={() => setRequestsReviewVisible(true)}
                  testID="community-review-requests-btn"
                />
              ) : null}
            </View>

            <SegmentedTabPills
              items={DETAIL_TABS}
              selectedKey={tab}
              onSelect={setTab}
              testID="community-detail-tabs"
            />

            {tab === 'plans' ? (
              <View style={styles.tabContent} testID="community-plans-tab">
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Upcoming plans
                </Text>
                {renderPlans()}
              </View>
            ) : null}

            {tab === 'posts' ? renderPosts() : null}

            {tab === 'members' ? (
              <View style={styles.tabContent} testID="community-members-tab">
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Members · {detail.memberCount}
                </Text>
                {renderMembers()}
              </View>
            ) : null}

            {tab === 'rules' ? (
              <View style={styles.tabContent} testID="community-rules-tab">
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Community guidelines
                </Text>
                {rules.map((rule, index) => (
                  <View
                    key={`${index}-${rule.slice(0, 20)}`}
                    style={[
                      styles.ruleCard,
                      { borderRadius: radii.xl, backgroundColor: colors.surfaceContainerLow },
                    ]}
                  >
                    <View
                      style={[
                        styles.ruleNumber,
                        { borderRadius: radii.full, backgroundColor: colors.secondaryContainer },
                      ]}
                    >
                      <Text
                        style={[
                          getTextStyle('label-md', fontsLoaded),
                          { color: colors.onSecondaryContainer },
                        ]}
                      >
                        {index + 1}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.ruleText,
                        getTextStyle('body-md', fontsLoaded),
                        { color: colors.onSurface },
                      ]}
                    >
                      {rule}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={requestSheetVisible}
        title={`Request to join ${detail.name}`}
        onClose={() => setRequestSheetVisible(false)}
      >
        <View style={styles.sheetStack}>
          <TextInputField
            label="Say hello to the organizers (optional)"
            placeholder="Share your interest or what kinds of plans you enjoy in Pune..."
            value={requestIntroNote}
            onChangeText={setRequestIntroNote}
            multiline
            maxLength={280}
          />
          <Button
            label="Send Join Request"
            fullWidth
            loading={submitJoinReqMutation.isPending}
            onPress={() => void handleSubmitJoinRequest()}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={requestsReviewVisible}
        title="Pending Join Requests"
        onClose={() => setRequestsReviewVisible(false)}
      >
        <View style={styles.sheetStack}>
          {joinRequestsQuery.isLoading ? (
            <SkeletonLoader variant="listRow" count={3} />
          ) : (joinRequestsQuery.data ?? []).length === 0 ? (
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              No pending requests right now.
            </Text>
          ) : (
            (joinRequestsQuery.data ?? []).map((req) => (
              <View
                key={req.id}
                style={[
                  styles.requestCard,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <View style={styles.postHeader}>
                  <Avatar name={req.displayName ?? 'Member'} uri={req.avatarUrl} size={36} />
                  <View style={styles.memberCopy}>
                    <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                      {req.displayName ?? 'Member'}
                    </Text>
                    {req.introNote ? (
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        “{req.introNote}”
                      </Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.quickActionRow}>
                  <Button
                    label="Approve"
                    compact
                    loading={reviewJoinReqMutation.isPending}
                    onPress={() =>
                      void reviewJoinReqMutation
                        .mutateAsync({ requestId: req.id, decision: 'APPROVED' })
                        .then(() => showToast({ message: 'Member approved!' }))
                    }
                    style={styles.flexBtn}
                  />
                  <Button
                    label="Decline"
                    variant="secondary"
                    compact
                    loading={reviewJoinReqMutation.isPending}
                    onPress={() =>
                      void reviewJoinReqMutation
                        .mutateAsync({ requestId: req.id, decision: 'REJECTED' })
                        .then(() => showToast({ message: 'Request declined.' }))
                    }
                    style={styles.flexBtn}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={activePostId !== null}
        title="Comments"
        onClose={() => setActivePostId(null)}
      >
        <View style={styles.sheetStack}>
          {postCommentsQuery.isLoading ? (
            <SkeletonLoader variant="listRow" count={3} />
          ) : (postCommentsQuery.data ?? []).length === 0 ? (
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              No comments yet. Start the thread below!
            </Text>
          ) : (
            (postCommentsQuery.data ?? []).map((comment) => (
              <View key={comment.id} style={styles.commentRow}>
                <Avatar name={comment.authorName} uri={comment.authorAvatarUrl} size={28} />
                <View style={styles.memberCopy}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    {comment.authorName}
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {comment.body}
                  </Text>
                </View>
              </View>
            ))
          )}
          <TextInputField
            label="Add a comment"
            placeholder="Write a helpful reply..."
            value={commentText}
            onChangeText={setCommentText}
            maxLength={600}
          />
          <Button
            label="Post comment"
            compact
            loading={addCommentMutation.isPending}
            onPress={() => void handleAddComment()}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={managedMember !== null}
        title={managedMember?.displayName ?? 'Member role'}
        onClose={() => setManagedMember(null)}
      >
        <View style={styles.sheetStack}>
          {(['ADMIN', 'MODERATOR', 'MEMBER'] as const).map((roleOption) => (
            <Button
              key={roleOption}
              label={`Set role: ${roleOption.charAt(0) + roleOption.slice(1).toLowerCase()}`}
              variant={managedMember?.role === roleOption ? 'primary' : 'secondary'}
              loading={updateRoleMutation.isPending}
              onPress={() => {
                if (!managedMember) return;
                void updateRoleMutation
                  .mutateAsync({ userId: managedMember.userId, role: roleOption })
                  .then(() => {
                    showToast({ message: `Updated role to ${roleOption.toLowerCase()}.` });
                    setManagedMember(null);
                  })
                  .catch(() => showToast({ message: 'Could not update member role.' }));
              }}
            />
          ))}
          {managedMember && !managedMember.isViewer ? (
            <Button
              label="Remove from community"
              variant="tertiary"
              iconName="person_remove"
              loading={removeMemberMutation.isPending}
              onPress={() => {
                if (!managedMember) return;
                void removeMemberMutation
                  .mutateAsync(managedMember.userId)
                  .then(() => {
                    showToast({ message: `${managedMember.displayName} removed from community.` });
                    setManagedMember(null);
                  })
                  .catch(() => showToast({ message: 'Could not remove member right now.' }));
              }}
              testID="community-remove-member-btn"
            />
          ) : null}
        </View>
      </BottomSheet>

      <CommunityAddMembersSheet
        visible={addMembersVisible}
        communityId={communityId}
        communityName={detail.name}
        isFull={Boolean(detail.isFull)}
        onClose={() => setAddMembersVisible(false)}
      />

      <BottomSheet
        visible={menuVisible}
        title="Community options"
        onClose={() => setMenuVisible(false)}
        testID="community-options-sheet"
      >
        <View style={styles.menuActions}>
          {isAdminViewer ? (
            <>
              <Pressable
                accessible
                accessibilityRole="button"
                onPress={() => {
                  setMenuVisible(false);
                  setAddMembersVisible(true);
                }}
                style={styles.menuRow}
              >
                <AppIcon name="person_add" size={20} color={colors.onSurface} />
                <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
                  Add members
                </Text>
              </Pressable>
              <Pressable
                accessible
                accessibilityRole="button"
                onPress={() => {
                  setMenuVisible(false);
                  router.push(`/communities/edit?id=${communityId}` as Href);
                }}
                style={styles.menuRow}
              >
                <AppIcon name="settings" size={20} color={colors.onSurface} />
                <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
                  Edit community, capacity & settings
                </Text>
              </Pressable>
              <Pressable
                accessible
                accessibilityRole="button"
                onPress={() => {
                  setMenuVisible(false);
                  setRequestsReviewVisible(true);
                }}
                style={styles.menuRow}
              >
                <AppIcon name="how_to_reg" size={20} color={colors.onSurface} />
                <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
                  Review join requests ({detail.pendingRequestsCount ?? 0})
                </Text>
              </Pressable>
            </>
          ) : null}
          {detail.isJoined ? (
            <Pressable
              accessible
              accessibilityRole="button"
              onPress={() => {
                setMenuVisible(false);
                setLeaveVisible(true);
              }}
              style={styles.menuRow}
              testID="community-leave-open"
            >
              <AppIcon name="arrow_back" size={20} color={colors.error} />
              <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.error }]}>
                Leave community
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessible
            accessibilityRole="button"
            onPress={reportCommunity}
            style={styles.menuRow}
            testID="community-report-open"
          >
            <AppIcon name="flag" size={20} color={colors.onSurface} />
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
              Report community
            </Text>
          </Pressable>
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={leaveVisible}
        title="Leave this community?"
        message={`You’ll no longer see ${detail.name} in My Communities. You can rejoin while it remains open.`}
        confirmLabel="Leave community"
        destructive
        loading={membershipMutation.isPending}
        onCancel={() => setLeaveVisible(false)}
        onConfirm={() => {
          setLeaveVisible(false);
          membershipMutation.mutate({ community, targetJoined: false });
        }}
        testID="community-leave-confirm"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingPage: { flex: 1 },
  loadingCover: { height: 210 },
  loadingContent: { paddingHorizontal: 20, paddingTop: 24, gap: 12 },
  errorPage: { flex: 1, justifyContent: 'center', padding: 20 },
  errorBack: { position: 'absolute', top: 0, left: 16, zIndex: 2 },
  cover: { height: 210, overflow: 'hidden' },
  coverControls: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  coverCaption: { position: 'absolute', left: 20, bottom: 46 },
  detailSheet: { paddingTop: 28, paddingBottom: 24 },
  detailContent: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 18,
  },
  communityHeading: { gap: 8 },
  inlinePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  categoryBadge: {
    minHeight: 28,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  adminCard: {
    minHeight: 68,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  adminIcon: { width: 38, alignItems: 'center' },
  adminCopy: { flex: 1, gap: 3 },
  primaryActions: { gap: 10 },
  quickActionRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  flexBtn: { flex: 1 },
  tabContent: { gap: 12 },
  cardList: { gap: 10 },
  activityCard: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  composerCard: { borderWidth: 1, padding: 14, gap: 10 },
  postCard: { borderWidth: 1, padding: 14, gap: 10 },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  postActions: { flexDirection: 'row', gap: 18, paddingTop: 4 },
  postActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 },
  memberRow: {
    minHeight: 68,
    padding: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberCopy: { flex: 1, gap: 2 },
  adminPill: { paddingHorizontal: 9, paddingVertical: 5 },
  ruleCard: { minHeight: 68, padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ruleNumber: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  ruleText: { flex: 1, paddingTop: 3 },
  loadMore: { alignSelf: 'center', marginVertical: 8 },
  sheetStack: { gap: 12, paddingBottom: 16 },
  requestCard: { borderWidth: 1, padding: 12, gap: 10 },
  commentRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  menuActions: { gap: 6, paddingBottom: 12 },
  menuRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
