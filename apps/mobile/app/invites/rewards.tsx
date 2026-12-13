import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReferralRewardsQuery } from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ReferralRewardsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const query = useReferralRewardsQuery();
  const data = query.data;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-invites-rewards">
      <TopAppHeader
        variant="stickyBar"
        title="Referral Rewards"
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        {query.isLoading || !data ? (
          <SkeletonLoader variant="card" count={3} />
        ) : (
          <>
            <View
              style={[
                styles.heroCard,
                { backgroundColor: colors.primaryContainer, borderRadius: radii.xl },
              ]}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                Total Experience Credits Earned
              </Text>
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                ₹{data.totalEarnedInr}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                {data.totalReferred} Pune friend{data.totalReferred === 1 ? '' : 's'} joined via your pass
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Community Milestones
              </Text>
              {data.milestones.map((m) => (
                <View key={m.target} style={styles.milestoneRow}>
                  <AppIcon
                    name={m.unlocked ? 'check_circle' : 'redeem'}
                    size={22}
                    color={m.unlocked ? colors.primary : colors.onSurfaceVariant}
                  />
                  <View style={styles.flex1}>
                    <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                      {m.title}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      Target: {m.target} referral{m.target === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <PillBadge
                    label={m.unlocked ? 'Unlocked' : 'Locked'}
                    tone={m.unlocked ? 'success' : 'neutral'}
                  />
                </View>
              ))}
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Earned Credits & Perks ({data.rewards.length})
              </Text>
              {data.rewards.length === 0 ? (
                <EmptyState
                  title="No rewards unlocked yet"
                  message="Share your QR invite pass with Pune friends to earn ₹100 credits on each referral."
                  iconName="redeem"
                  primaryActionLabel="Open Invite Pass"
                  onPrimaryAction={() => router.replace('/invites' as Href)}
                />
              ) : (
                data.rewards.map((reward) => (
                  <View key={reward.id} style={styles.rewardRow}>
                    <View style={styles.flex1}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        {reward.rewardTitle}
                      </Text>
                      <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                        Earned {formatShortDate(reward.earnedAt)} · ₹{reward.amountInr}
                      </Text>
                    </View>
                    <PillBadge
                      label={reward.status}
                      tone={reward.status === 'EARNED' ? 'success' : 'secondary'}
                    />
                  </View>
                ))
              )}
            </View>

            <Button
              label="Invite More Friends"
              iconName="share"
              fullWidth
              onPress={() => router.replace('/invites' as Href)}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  heroCard: { padding: 20, gap: 6 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  milestoneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rewardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  flex1: { flex: 1, gap: 2 },
});
