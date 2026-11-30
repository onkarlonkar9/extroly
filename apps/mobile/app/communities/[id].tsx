import React, { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  useCommunityActivitiesQuery,
  useCommunityDetailQuery,
  useCommunityMembersQuery,
  useToggleCommunityMembershipMutation,
} from '../../src/features/communities/hooks/useCommunities';
import type { CommunityMemberDto } from '../../src/features/communities/api/communitiesApi';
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
  SegmentedTabPills,
  SkeletonLoader,
} from '../../src/shared/components';
import { EditorialIllustration } from '../../src/shared/components/EditorialIllustration';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';

type CommunityDetailTab = 'plans' | 'members' | 'rules';

const DETAIL_TABS = [
  { key: 'plans', label: 'Plans' },
  { key: 'members', label: 'Members' },
  { key: 'rules', label: 'Rules' },
] as const;

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function MemberRow({
  member,
  onPress,
}: {
  member: CommunityMemberDto;
  onPress: () => void;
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
      {member.role === 'ADMIN' ? (
        <View
          style={[
            styles.adminPill,
            { borderRadius: radii.full, backgroundColor: colors.secondaryContainer },
          ]}
        >
          <Text
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}
          >
            Admin
          </Text>
        </View>
      ) : null}
      <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

export default function CommunityDetailScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const communityId = firstParam(params.id);
  const isOffline = useNetworkStore(selectIsOffline);
  const detailQuery = useCommunityDetailQuery(communityId);
  const [tab, setTab] = useState<CommunityDetailTab>('plans');
  const [menuVisible, setMenuVisible] = useState(false);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const membershipMutation = useToggleCommunityMembershipMutation();
  const activitiesQuery = useCommunityActivitiesQuery(communityId, tab === 'plans');
  const membersQuery = useCommunityMembersQuery(communityId, tab === 'members');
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
  const members = membersQuery.data?.pages.flatMap((page) => page.items) ?? [];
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

  if (!detail && detailQuery.isLoading) {
    return (
      <View style={[styles.loadingPage, { backgroundColor: colors.background }]}>
        <View style={{ height: 210 }}>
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
            onPress={() => openMemberProfile(member)}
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
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onSurface }]}
              >
                {detail.name}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {`${detail.neighborhood?.name ?? 'Pune'} · ${detail.memberCount} members`}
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

            <Button
              label={
                membershipMutation.isPending &&
                membershipMutation.variables?.community.id === community.id
                  ? 'Updating membership'
                  : detail.isJoined
                    ? 'Joined · Alerts On'
                    : detail.joinPolicy === 'OPEN'
                      ? 'Join community'
                      : 'Requests coming later'
              }
              variant={detail.isJoined ? 'secondary' : 'primary'}
              fullWidth
              loading={
                membershipMutation.isPending &&
                membershipMutation.variables?.community.id === community.id
              }
              disabled={detail.joinPolicy !== 'OPEN' && !detail.isJoined}
              onPress={() => {
                if (detail.isJoined) setLeaveVisible(true);
                else membershipMutation.mutate({ community, targetJoined: true });
              }}
              testID="community-membership-button"
            />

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
        visible={menuVisible}
        title="Community options"
        onClose={() => setMenuVisible(false)}
        testID="community-options-sheet"
      >
        <View style={styles.menuActions}>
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
    gap: 20,
  },
  communityHeading: { gap: 8 },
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
  tabContent: { gap: 12 },
  cardList: { gap: 10 },
  activityCard: { width: '100%', maxWidth: 640, alignSelf: 'center' },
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
  menuActions: { gap: 6, paddingBottom: 12 },
  menuRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
