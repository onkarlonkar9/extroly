import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image as RNImage,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import type { ActivityGroupSummaryDto, CommunityInviteDto, CommunityJoinRequestDto } from '@extroly/contracts';
import type { AppIconName } from '../../../shared/components/AppIcon';
import {
  communityQueryKeys,
  useCommunitiesQuery,
  useToggleCommunityMembershipMutation,
} from '../hooks/useCommunities';
import {
  communityManagementQueryKeys,
  useActivityGroupsQuery,
  useMyCommunityInvitesQuery,
  useMyCommunityRequestsQuery,
  useRespondCommunityInviteMutation,
} from '../hooks/useCommunityManagement';
import {
  useMyActivityInvitationsQuery,
  useRespondActivityInvitationMutation,
} from '../../activities/hooks/useActivityInvitations';
import type { ActivityInvitationItem } from '../../activities/api/activitiesApi';
import { phase23Api } from '../../social/api/phase23Api';
import { CommunityCreateDrawer } from './CommunityCreateDrawer';
import {
  AppIcon,
  BottomSheet,
  Button,
  CommunityCard,
  EditorialIllustration,
  EmptyState,
  ExtrolyBrandMark,
  IconButton,
  PillBadge,
  SearchBar,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../../shared/components';
import { isApiClientError } from '../../../shared/api/types';
import { useToastStore } from '../../../shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { CANONICAL_CATEGORIES } from '../../../shared/models/categories';
import { resolveCategoryCoverIllustration } from '../../../shared/assets/illustrations';
import type { CommunitySummary } from '../../../shared/models/activity';
import type { CommunityDiscoveryScope } from '../api/communitiesApi';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';

type DirectoryScope = CommunityDiscoveryScope;

const DISCOVERY_SCOPES: ReadonlyArray<{
  key: DirectoryScope;
  label: string;
  icon: AppIconName;
}> = [
  { key: 'my', label: 'My Communities', icon: 'groups' },
  { key: 'public', label: 'Public', icon: 'public' },
  { key: 'private', label: 'Private', icon: 'lock' },
  { key: 'close_friends', label: 'Close Friends', icon: 'favorite' },
  { key: 'activity_groups', label: 'Activity Groups', icon: 'event' },
  { key: 'invitations', label: 'Invitations', icon: 'mail' },
  { key: 'pending_requests', label: 'Pending Requests', icon: 'hourglass_empty' },
];

const COMMUNITY_LIST_SCOPES = new Set<DirectoryScope>([
  'my',
  'public',
  'private',
  'close_friends',
]);

const CATEGORY_FILTERS: Array<{
  slug: string | null;
  label: string;
  iconName: AppIconName;
  tint: 'primary' | 'secondary' | 'primaryContainer';
}> = [
  { slug: null, label: 'All', iconName: 'apps', tint: 'primaryContainer' },
  ...CANONICAL_CATEGORIES.map((category) => ({
    slug: category.slug,
    label: category.shortLabel,
    iconName: category.iconName,
    tint: category.tint,
  })),
];

export interface CommunitiesDirectoryViewProps {
  /** Render with tab-style spacing and without a back arrow for embedded directory experiences. */
  asTab?: boolean;
  onCreatePress?: () => void;
}

function formatDateTime(value?: string): string {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function CommunitiesDirectoryView({
  asTab = false,
  onCreatePress,
}: CommunitiesDirectoryViewProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const routeParams = useLocalSearchParams<{ mine?: string | string[] }>();
  const initialMine = Array.isArray(routeParams.mine) ? routeParams.mine[0] : routeParams.mine;
  const isOffline = useNetworkStore(selectIsOffline);

  const [scope, setScope] = useState<DirectoryScope>(initialMine === 'true' ? 'my' : 'public');
  const [categorySlug, setCategorySlug] = useState<string | undefined>();
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [drawerVisible, setDrawerVisible] = useState(false);

  const [requestTarget, setRequestTarget] = useState<CommunitySummary | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    if (initialMine === 'true') setScope('my');
  }, [initialMine]);

  const isCommunityScope = COMMUNITY_LIST_SCOPES.has(scope);

  const params = useMemo(
    () => ({
      q: debouncedSearch.trim() || undefined,
      categorySlug: isCommunityScope ? categorySlug : undefined,
      mine: scope === 'my',
      scope,
      limit: 20,
    }),
    [categorySlug, debouncedSearch, isCommunityScope, scope],
  );

  const communitiesQuery = useCommunitiesQuery(params, isCommunityScope);
  const membershipMutation = useToggleCommunityMembershipMutation();

  const activityGroupsQuery = useActivityGroupsQuery(scope === 'activity_groups');
  const communityInvitesQuery = useMyCommunityInvitesQuery(true);
  const activityInvitesQuery = useMyActivityInvitationsQuery(true);
  const requestsQuery = useMyCommunityRequestsQuery(true);

  const respondCommunityInvite = useRespondCommunityInviteMutation();
  const respondActivityInvite = useRespondActivityInvitationMutation();

  const communities = useMemo(
    () => communitiesQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [communitiesQuery.data],
  );

  const filteredActivityGroups = useMemo(() => {
    const groups = Array.isArray(activityGroupsQuery.data) ? activityGroupsQuery.data : [];
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.venueName.toLowerCase().includes(q) ||
        g.hostName.toLowerCase().includes(q),
    );
  }, [activityGroupsQuery.data, debouncedSearch]);

  const communityInvites = Array.isArray(communityInvitesQuery.data)
    ? communityInvitesQuery.data
    : [];
  const activityInvites = Array.isArray(activityInvitesQuery.data)
    ? activityInvitesQuery.data
    : [];
  const requestsData = requestsQuery.data;
  const outgoingRequests = Array.isArray(requestsData?.outgoing) ? requestsData.outgoing : [];
  const incomingRequests = Array.isArray(requestsData?.incoming) ? requestsData.incoming : [];

  const totalInvitationsCount = communityInvites.length + activityInvites.length;
  const totalRequestsCount = outgoingRequests.length + incomingRequests.length;
  const [reviewingRequestId, setReviewingRequestId] = useState<string | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as Href);
  };

  const openCommunity = (communityId: string) => {
    router.push(`/communities/${communityId}` as Href);
  };

  const handleOpenCreate = () => {
    if (onCreatePress) {
      onCreatePress();
      return;
    }
    setDrawerVisible(true);
  };

  const handleCardJoinPress = (community: CommunitySummary) => {
    if (community.isJoined) {
      openCommunity(community.id);
      return;
    }
    if (community.isFull) {
      showToast({ message: 'This group has reached its maximum capacity.' });
      return;
    }
    if (community.isOpenForJoining === false) {
      showToast({ message: 'Membership is currently closed for this group.' });
      return;
    }
    if (
      community.joinPolicy === 'APPROVAL_REQUIRED' ||
      community.visibility === 'PRIVATE' ||
      community.visibility === 'CLOSE_FRIENDS'
    ) {
      setRequestTarget(community);
      setRequestNote('');
      return;
    }
    membershipMutation.mutate({ community, targetJoined: true });
  };

  const handleSubmitJoinRequest = async () => {
    if (!requestTarget) return;
    setSubmittingRequest(true);
    try {
      const res = await phase23Api.submitCommunityJoinRequest(
        requestTarget.id,
        requestNote.trim(),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: communityQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['communities'] }),
      ]);
      showToast({
        message:
          res.outcome === 'JOINED'
            ? `Joined ${requestTarget.name}!`
            : `Join request sent to ${requestTarget.name}.`,
      });
      setRequestTarget(null);
      setRequestNote('');
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not submit join request right now.',
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleRespondCommunityInvite = async (
    invite: CommunityInviteDto,
    decision: 'ACCEPTED' | 'DECLINED',
  ) => {
    try {
      await respondCommunityInvite.mutateAsync({
        inviteId: invite.id,
        input: { decision },
      });
      showToast({
        message:
          decision === 'ACCEPTED'
            ? `Joined ${invite.communityName ?? 'community'}!`
            : 'Invitation declined.',
      });
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not respond to this invitation.',
      });
    }
  };

  const handleRespondActivityInvite = async (
    invite: ActivityInvitationItem,
    decision: 'ACCEPTED' | 'DECLINED',
  ) => {
    try {
      const res = await respondActivityInvite.mutateAsync({
        invitationId: invite.id,
        decision,
      });
      if (decision === 'ACCEPTED') {
        showToast({
          message:
            res.outcome === 'JOINED'
              ? `Joined ${invite.activityTitle ?? 'activity'}!`
              : res.outcome === 'REQUEST_PENDING'
                ? 'Request sent to the host.'
                : 'Invitation accepted — you can now open this private plan.',
        });
      } else {
        showToast({ message: 'Invitation declined.' });
      }
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not update activity invitation.',
      });
    }
  };

  const handleReviewIncomingRequest = async (
    req: CommunityJoinRequestDto,
    decision: 'APPROVED' | 'REJECTED',
  ) => {
    setReviewingRequestId(req.id);
    try {
      await phase23Api.reviewCommunityJoinRequest(req.communityId, req.id, decision);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: communityManagementQueryKeys.myRequests }),
        queryClient.invalidateQueries({ queryKey: communityQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['communities'] }),
      ]);
      showToast({
        message: decision === 'APPROVED' ? 'Member request approved!' : 'Request declined.',
      });
    } catch (error) {
      showToast({
        message: isApiClientError(error) ? error.message : 'Could not update request right now.',
      });
    } finally {
      setReviewingRequestId(null);
    }
  };

  const scopeTitleMap: Record<DirectoryScope, string> = {
    my: 'My communities',
    public: 'Public communities',
    private: 'Private communities',
    close_friends: 'Close Friends circles',
    activity_groups: 'Activity participant groups',
    invitations: 'Invitations',
    pending_requests: 'Pending join requests',
  };

  const scopeCount =
    scope === 'activity_groups'
      ? filteredActivityGroups.length
      : scope === 'invitations'
        ? totalInvitationsCount
        : scope === 'pending_requests'
          ? totalRequestsCount
          : communities.length;

  const topLeftSlot = asTab ? (
    <View style={styles.leftPills}>
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel="Extroly Home"
        onPress={() => router.navigate('/(tabs)' as Href)}
        style={[
          styles.brandChip,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
        ]}
      >
        <ExtrolyBrandMark size={20} accessibilityLabel="Extroly" />
        <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
          EXTROLY
        </Text>
      </Pressable>
      <View
        style={[
          styles.cityChip,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
        ]}
      >
        <AppIcon name="location_on" size={15} color={colors.primary} />
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          Pune
        </Text>
      </View>
    </View>
  ) : (
    <IconButton
      iconName="arrow_back"
      accessibilityLabel="Back"
      surface="neutral"
      onPress={goBack}
      testID="communities-back"
    />
  );

  const topRightSlot = (
    <View style={styles.rightPills}>
      <IconButton
        iconName="notifications"
        accessibilityLabel="Notifications"
        surface="neutral"
        onPress={() => router.push('/notifications' as Href)}
        testID="communities-notifications"
      />
    </View>
  );

  const renderHeader = (
    <View>
      <TopAppHeader
        variant="illustratedHero"
        illustration="hero_communities"
        heroHeight={196}
        topLeftSlot={topLeftSlot}
        topRightSlot={topRightSlot}
        bottomContent={
          <View style={styles.heroCopy}>
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}
            >
              Communities
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimary }]}>
              Circles, Close Friends, and activity groups across Pune.
            </Text>
          </View>
        }
        testID="communities-hero"
      />

      <View
        style={[
          styles.sheet,
          {
            marginTop: -20,
            borderTopLeftRadius: radii['2xl'],
            borderTopRightRadius: radii['2xl'],
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <View style={styles.content}>
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            onDebouncedChange={setDebouncedSearch}
            placeholder={
              scope === 'activity_groups' ? 'Search activity groups...' : 'Search communities...'
            }
            accessibilityLabel="Search Pune communities"
            testID="communities-search"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.scopeScroll}
            contentContainerStyle={styles.scopeRow}
            testID="communities-directory-tabs"
          >
            {DISCOVERY_SCOPES.map((item) => {
              const selected = scope === item.key;
              const badge =
                item.key === 'invitations' && totalInvitationsCount > 0
                  ? ` (${totalInvitationsCount})`
                  : item.key === 'pending_requests' && totalRequestsCount > 0
                    ? ` (${totalRequestsCount})`
                    : '';
              return (
                <Pressable
                  key={item.key}
                  accessible
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setScope(item.key)}
                  style={[
                    styles.scopePill,
                    {
                      borderRadius: radii.full,
                      borderColor: selected ? colors.primary : colors.outlineVariant,
                      backgroundColor: selected ? colors.primary : colors.surfaceContainerLow,
                    },
                  ]}
                  testID={`communities-scope-${item.key}`}
                >
                  <AppIcon
                    name={item.icon}
                    size={16}
                    color={selected ? colors.onPrimary : colors.onSurfaceVariant}
                  />
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      { color: selected ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {`${item.label}${badge}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {isCommunityScope ? (
            <ScrollView
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.categoryScroll}
              contentContainerStyle={styles.categoryGrid}
              testID="communities-category-grid"
            >
              {CATEGORY_FILTERS.map((category) => {
                const selected = (categorySlug ?? null) === category.slug;
                const idleColor = colors[category.tint];
                return (
                  <Pressable
                    key={category.label}
                    accessible
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${category.label} communities`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => setCategorySlug(category.slug ?? undefined)}
                    style={({ pressed }) => [styles.categoryItem, pressed && styles.pressed]}
                    testID={`communities-category-${category.slug ?? 'all'}`}
                  >
                    <View
                      style={[
                        styles.categoryIcon,
                        {
                          borderRadius: radii.full,
                          borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                          borderWidth: 1,
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : colors.surfaceContainerLow,
                        },
                      ]}
                    >
                      <AppIcon
                        name={category.iconName}
                        size={22}
                        color={selected ? colors.onPrimary : idleColor}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={[
                        getTextStyle('label-md', fontsLoaded),
                        { color: selected ? colors.primary : colors.onSurface },
                      ]}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <View style={styles.countHeader}>
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {scopeTitleMap[scope]}
            </Text>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
              {`${scopeCount}`}
            </Text>
          </View>

          {communitiesQuery.isError && communities.length > 0 && isCommunityScope ? (
            <View
              style={[
                styles.retryBanner,
                { borderRadius: radii.lg, backgroundColor: colors.warningContainer },
              ]}
              testID="communities-refresh-error"
            >
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
              >
                Couldn’t refresh. Your saved communities are still here.
              </Text>
              <Button
                label="Retry"
                compact
                variant="tertiary"
                onPress={() => void communitiesQuery.refetch()}
              />
            </View>
          ) : null}

          {isOffline ? (
            <View style={[styles.offlineNote, { backgroundColor: colors.surfaceContainerLow }]}>
              <AppIcon name="wifi_off" size={18} color={colors.onSurfaceVariant} />
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Offline · showing saved communities
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  const renderActivityGroupItem = ({ item }: { item: ActivityGroupSummaryDto }) => {
    const coverIllustration = resolveCategoryCoverIllustration(undefined);
    const hasCover = Boolean(item.coverUrl && /^https?:\/\//i.test(item.coverUrl));
    const isPrivate = item.visibility && item.visibility !== 'PUBLIC';
    const isFull = item.joinedCount >= item.maxParticipants;

    return (
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: colors.surfaceContainerLow,
            borderColor: colors.outlineVariant,
            borderRadius: radii.xl,
          },
        ]}
        testID={`activity-group-${item.conversationId}`}
      >
        <Pressable
          onPress={() => router.push(`/activities/${item.activityId}` as Href)}
          style={styles.groupCardTop}
        >
          {hasCover ? (
            <RNImage
              source={{ uri: item.coverUrl }}
              style={[styles.groupThumb, { borderRadius: radii.lg }]}
            />
          ) : (
            <EditorialIllustration name={coverIllustration.key} width={52} height={52} borderRadius={14} />
          )}
          <View style={styles.groupCardCopy}>
            <Text
              numberOfLines={1}
              style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
            >
              {item.title}
            </Text>
            <View style={styles.inlineBadges}>
              <PillBadge
                label={isPrivate ? 'Private' : 'Public'}
                tone={isPrivate ? 'neutral' : 'primary'}
                iconName={isPrivate ? 'lock' : 'public'}
              />
              {isFull ? <PillBadge label="Full" tone="warning" /> : null}
            </View>
            <Text
              numberOfLines={1}
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {`${formatDateTime(item.startTime)} · ${item.venueName}`}
            </Text>
            <Text
              numberOfLines={1}
              style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {`${item.joinedCount}/${item.maxParticipants} going · Host: ${item.hostName}`}
            </Text>
          </View>
        </Pressable>
        <View style={styles.groupActions}>
          <Button
            label="Activity Details"
            variant="secondary"
            compact
            onPress={() => router.push(`/activities/${item.activityId}` as Href)}
            style={styles.flexOne}
          />
          <Button
            label="Open Group"
            iconName="chat"
            compact
            onPress={() => router.push(`/chat/${item.conversationId}` as Href)}
            style={styles.flexOne}
          />
        </View>
      </View>
    );
  };

  const renderSpecialScopeContent = () => {
    if (scope === 'activity_groups') {
      if (activityGroupsQuery.isLoading) {
        return (
          <View style={styles.loadingList}>
            <SkeletonLoader variant="card" count={3} />
          </View>
        );
      }
      if (activityGroupsQuery.isError && filteredActivityGroups.length === 0) {
        return (
          <EmptyState
            title="Could not load activity groups"
            message="Tap retry to refresh your activity chats."
            illustration={isOffline ? 'empty_offline' : 'empty_search'}
            primaryActionLabel="Retry"
            onPrimaryAction={() => void activityGroupsQuery.refetch()}
          />
        );
      }
      if (filteredActivityGroups.length === 0) {
        return (
          <EmptyState
            title="No activity groups yet"
            message="When you host or join an activity, its participant group appears here."
            illustration="empty_search"
            primaryActionLabel="Explore activities"
            onPrimaryAction={() => router.navigate('/(tabs)/explore' as Href)}
          />
        );
      }
      return (
        <View style={styles.specialList}>
          {filteredActivityGroups.map((group) => (
            <React.Fragment key={group.conversationId}>
              {renderActivityGroupItem({ item: group })}
            </React.Fragment>
          ))}
        </View>
      );
    }

    if (scope === 'invitations') {
      if (communityInvitesQuery.isLoading || activityInvitesQuery.isLoading) {
        return (
          <View style={styles.loadingList}>
            <SkeletonLoader variant="card" count={3} />
          </View>
        );
      }
      if (
        (communityInvitesQuery.isError || activityInvitesQuery.isError) &&
        totalInvitationsCount === 0
      ) {
        return (
          <EmptyState
            title="Could not load invitations"
            message="Tap retry to refresh your group and activity invitations."
            illustration={isOffline ? 'empty_offline' : 'empty_search'}
            primaryActionLabel="Retry"
            onPrimaryAction={() => {
              void communityInvitesQuery.refetch();
              void activityInvitesQuery.refetch();
            }}
          />
        );
      }
      if (totalInvitationsCount === 0) {
        return (
          <EmptyState
            title="No pending invitations"
            message="Community and private activity invites from hosts and friends will appear here."
            illustration="empty_search"
          />
        );
      }
      return (
        <View style={styles.specialList}>
          {communityInvites.map((invite) => (
            <View
              key={`com-inv-${invite.id}`}
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID={`community-invite-${invite.id}`}
            >
              <View style={styles.groupCardTop}>
                <View style={styles.groupCardCopy}>
                  <PillBadge
                    label={
                      invite.communityVisibility === 'CLOSE_FRIENDS'
                        ? 'Close Friends Invite'
                        : invite.communityVisibility === 'PRIVATE'
                          ? 'Private Group Invite'
                          : 'Community Invite'
                    }
                    tone="secondary"
                    iconName="mail"
                  />
                  <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                    {invite.communityName ?? 'Community circle'}
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {`Invited by ${invite.inviterName ?? 'a member'}`}
                    {invite.communityMemberCount !== undefined
                      ? ` · ${invite.communityMemberCount}${invite.communityMaxMembers ? `/${invite.communityMaxMembers}` : ''} members`
                      : ''}
                  </Text>
                </View>
              </View>
              <View style={styles.groupActions}>
                <Button
                  label="Decline"
                  variant="secondary"
                  compact
                  loading={respondCommunityInvite.isPending}
                  onPress={() => void handleRespondCommunityInvite(invite, 'DECLINED')}
                  style={styles.flexOne}
                />
                <Button
                  label="Accept & Join"
                  compact
                  loading={respondCommunityInvite.isPending}
                  onPress={() => void handleRespondCommunityInvite(invite, 'ACCEPTED')}
                  style={styles.flexOne}
                />
              </View>
            </View>
          ))}

          {activityInvites.map((invite) => (
            <View
              key={`act-inv-${invite.id}`}
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID={`activity-invite-${invite.id}`}
            >
              <View style={styles.groupCardTop}>
                <View style={styles.groupCardCopy}>
                  <PillBadge
                    label={
                      invite.activityVisibility === 'PRIVATE'
                        ? 'Private Activity Invite'
                        : 'Activity Invite'
                    }
                    tone="primary"
                    iconName="event"
                  />
                  <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                    {invite.activityTitle ?? 'Upcoming activity'}
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {`Hosted by ${invite.inviterName ?? 'Host'} · ${invite.activityVenueName ?? 'Pune'}`}
                  </Text>
                  {invite.message ? (
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      “{invite.message}”
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.groupActions}>
                <Button
                  label="Decline"
                  variant="secondary"
                  compact
                  loading={respondActivityInvite.isPending}
                  onPress={() => void handleRespondActivityInvite(invite, 'DECLINED')}
                  style={styles.flexOne}
                />
                <Button
                  label="Accept"
                  compact
                  loading={respondActivityInvite.isPending}
                  onPress={() => void handleRespondActivityInvite(invite, 'ACCEPTED')}
                  style={styles.flexOne}
                />
              </View>
            </View>
          ))}
        </View>
      );
    }

    if (scope === 'pending_requests') {
      if (requestsQuery.isLoading) {
        return (
          <View style={styles.loadingList}>
            <SkeletonLoader variant="card" count={3} />
          </View>
        );
      }
      if (requestsQuery.isError && totalRequestsCount === 0) {
        return (
          <EmptyState
            title="Could not load requests"
            message="Tap retry to refresh pending membership requests."
            illustration={isOffline ? 'empty_offline' : 'empty_search'}
            primaryActionLabel="Retry"
            onPrimaryAction={() => void requestsQuery.refetch()}
          />
        );
      }
      if (totalRequestsCount === 0) {
        return (
          <EmptyState
            title="No pending requests"
            message="Requests you send or receive to join private or approval-required groups will appear here."
            illustration="empty_search"
          />
        );
      }
      return (
        <View style={styles.specialList}>
          {incomingRequests.map((req: CommunityJoinRequestDto) => (
            <View
              key={`in-${req.id}`}
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID={`community-incoming-request-${req.id}`}
            >
              <View style={styles.groupCardTop}>
                <View style={styles.groupCardCopy}>
                  <PillBadge
                    label="Admin Review"
                    tone="secondary"
                    iconName="how_to_reg"
                  />
                  <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                    {req.displayName ?? 'Member'} → {req.communityName ?? 'Community'}
                  </Text>
                  {req.introNote ? (
                    <Text
                      style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                    >
                      “{req.introNote}”
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.groupActions}>
                <Button
                  label="Decline"
                  variant="secondary"
                  compact
                  loading={reviewingRequestId === req.id}
                  disabled={reviewingRequestId === req.id}
                  onPress={() => void handleReviewIncomingRequest(req, 'REJECTED')}
                  style={styles.flexOne}
                />
                <Button
                  label="Approve"
                  compact
                  loading={reviewingRequestId === req.id}
                  disabled={reviewingRequestId === req.id}
                  onPress={() => void handleReviewIncomingRequest(req, 'APPROVED')}
                  style={styles.flexOne}
                />
              </View>
            </View>
          ))}

          {outgoingRequests.map((req: CommunityJoinRequestDto) => (
            <View
              key={`out-${req.id}`}
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID={`community-request-${req.id}`}
            >
              <View style={styles.groupCardTop}>
                <View style={styles.groupCardCopy}>
                  <PillBadge
                    label="Approval Pending"
                    tone="warning"
                    iconName="hourglass_empty"
                  />
                  <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                    {req.communityName ?? 'Community'}
                  </Text>
                  {req.introNote ? (
                    <Text
                      style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                    >
                      “{req.introNote}”
                    </Text>
                  ) : null}
                </View>
                <Button
                  label="View"
                  variant="secondary"
                  compact
                  onPress={() => openCommunity(req.communityId)}
                />
              </View>
            </View>
          ))}
        </View>
      );
    }

    return undefined;
  };

  const emptyState = !isCommunityScope ? (
    renderSpecialScopeContent()
  ) : communitiesQuery.isLoading ? (
    <View style={styles.loadingList}>
      <SkeletonLoader variant="card" count={4} testID="communities-skeleton" />
    </View>
  ) : communitiesQuery.isError ? (
    <EmptyState
      title={isOffline ? 'Your communities are offline' : 'Communities could not load'}
      message={
        isOffline
          ? 'Reconnect to load this list. Previously saved communities will appear here.'
          : 'We could not load Pune communities. Try again.'
      }
      illustration={isOffline ? 'empty_offline' : 'empty_search'}
      primaryActionLabel="Retry"
      onPrimaryAction={() => void communitiesQuery.refetch()}
      testID="communities-load-error"
    />
  ) : scope === 'my' ? (
    <EmptyState
      title="Your circle starts here"
      message="Join a community or tap + to compose a Public, Private or Close Friends circle."
      illustration="empty_search"
      primaryActionLabel="Explore public groups"
      onPrimaryAction={() => setScope('public')}
      testID="my-communities-empty"
    />
  ) : (
    <EmptyState
      title={debouncedSearch ? 'No communities found' : 'No communities here yet'}
      message="Try another category or create your own community with the + button."
      illustration="empty_search"
      primaryActionLabel="Show all public"
      onPrimaryAction={() => {
        setSearchText('');
        setDebouncedSearch('');
        setCategorySlug(undefined);
        setScope('public');
      }}
      testID="communities-empty"
    />
  );

  const listData = isCommunityScope ? communities : [];

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}
      testID="screen-SCR-COM-01"
    >
      <FlatList
        data={listData}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.communityCardWrap}>
            <CommunityCard
              community={item}
              onPress={() => openCommunity(item.id)}
              onJoinPress={() => handleCardJoinPress(item)}
              isJoining={
                membershipMutation.isPending && membershipMutation.variables?.community.id === item.id
              }
              style={[styles.communityCard, { backgroundColor: colors.surfaceContainerLow }]}
              testID={`community-${item.id}`}
            />
          </View>
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={emptyState}
        ListFooterComponent={
          isCommunityScope && communitiesQuery.isFetchingNextPage ? (
            <View style={styles.footerLoading}>
              <SkeletonLoader variant="card" count={1} />
            </View>
          ) : isCommunityScope && communitiesQuery.hasNextPage ? (
            <Button
              label="Load more communities"
              variant="secondary"
              onPress={() => void communitiesQuery.fetchNextPage()}
              style={styles.loadMore}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: asTab ? Math.max(96, insets.bottom + 84) : Math.max(88, insets.bottom + 76) },
        ]}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        initialNumToRender={6}
        windowSize={5}
        refreshControl={
          <RefreshControl
            refreshing={communitiesQuery.isRefetching && !communitiesQuery.isFetchingNextPage}
            onRefresh={() => {
              if (isCommunityScope) {
                void communitiesQuery.refetch();
              } else if (scope === 'activity_groups') {
                void activityGroupsQuery.refetch();
              } else if (scope === 'invitations') {
                void Promise.all([
                  communityInvitesQuery.refetch(),
                  activityInvitesQuery.refetch(),
                ]);
              } else {
                void requestsQuery.refetch();
              }
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={() => {
          if (
            isCommunityScope &&
            communitiesQuery.hasNextPage &&
            !communitiesQuery.isFetchingNextPage
          ) {
            void communitiesQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.45}
        testID="communities-directory-list"
      />

      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel="Create Community"
        onPress={handleOpenCreate}
        style={({ pressed }) => [
          styles.createFab,
          elevation.level3,
          {
            backgroundColor: colors.primary,
            borderRadius: radii.full,
            bottom: asTab ? 20 : Math.max(20, insets.bottom + 18),
            opacity: pressed ? 0.9 : 1,
          },
        ]}
        testID="communities-create-button"
      >
        <AppIcon name="add" size={24} color={colors.onPrimary} />
      </Pressable>

      <CommunityCreateDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        onCreated={(id) => openCommunity(id)}
      />

      <BottomSheet
        visible={requestTarget !== null}
        title={`Request to join ${requestTarget?.name ?? ''}`}
        onClose={() => setRequestTarget(null)}
      >
        <View style={styles.sheetStack}>
          <TextInputField
            label="Say hello to the organizers (optional)"
            placeholder="Share why you’d like to join this circle..."
            value={requestNote}
            onChangeText={setRequestNote}
            multiline
            maxLength={280}
          />
          <Button
            label="Send Join Request"
            fullWidth
            loading={submittingRequest}
            onPress={() => void handleSubmitJoinRequest()}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: { flexGrow: 1 },
  leftPills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rightPills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  heroCopy: { gap: 4 },
  sheet: {
    paddingTop: 20,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 14,
  },
  scopeScroll: {
    marginHorizontal: -16,
  },
  scopeRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  scopePill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryScroll: {
    marginHorizontal: -16,
  },
  categoryGrid: {
    paddingHorizontal: 16,
    gap: 10,
  },
  categoryItem: {
    width: 64,
    minHeight: 74,
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  categoryIcon: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pressed: { opacity: 0.8 },
  retryBanner: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  offlineNote: {
    minHeight: 34,
    alignSelf: 'flex-start',
    borderRadius: 17,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  loadingList: { paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  specialList: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  sectionCard: {
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  groupCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  groupThumb: {
    width: 52,
    height: 52,
  },
  groupCardCopy: {
    flex: 1,
    gap: 4,
  },
  inlineBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  groupActions: {
    flexDirection: 'row',
    gap: 10,
  },
  flexOne: { flex: 1 },
  communityCardWrap: {
    width: '100%',
    maxWidth: 672,
    alignSelf: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  communityCard: {
    width: '100%',
  },
  footerLoading: { paddingHorizontal: 16, paddingVertical: 12 },
  loadMore: { alignSelf: 'center', marginVertical: 12 },
  createFab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetStack: { gap: 12, paddingBottom: 16 },
});
