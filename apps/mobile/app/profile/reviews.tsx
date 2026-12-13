import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMyReviewsQuery } from '../../src/features/social/hooks/usePhase23';
import {
  Avatar,
  EmptyState,
  PillBadge,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type ReviewTab = 'received' | 'given';

function formatKudosLabel(badge: string): string {
  return badge
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ProfileReviewsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const query = useMyReviewsQuery();
  const [tab, setTab] = useState<ReviewTab>('received');

  const kudosSummary = query.data?.kudosReceived ?? [];
  const items =
    tab === 'received' ? (query.data?.reviewsReceived ?? []) : (query.data?.reviewsGiven ?? []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-profile-reviews">
      <TopAppHeader
        variant="stickyBar"
        title="My Reviews & Kudos"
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
        {kudosSummary.length > 0 ? (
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
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Community Kudos Earned
            </Text>
            <View style={styles.kudosRow}>
              {kudosSummary.map((k) => (
                <PillBadge
                  key={k.badge}
                  label={`${formatKudosLabel(k.badge)} (${k.count})`}
                  tone="secondary"
                  iconName="verified"
                />
              ))}
            </View>
          </View>
        ) : null}

        <SegmentedTabPills
          items={[
            { key: 'received', label: `Received (${query.data?.reviewsReceived.length ?? 0})` },
            { key: 'given', label: `Given (${query.data?.reviewsGiven.length ?? 0})` },
          ]}
          selectedKey={tab}
          onSelect={setTab}
        />

        {query.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : items.length === 0 ? (
          <EmptyState
            title={tab === 'received' ? 'No reviews received yet' : 'No reviews written yet'}
            message="Host or attend Pune plans to share feedback and earn group kudos badges."
            iconName="reviews"
          />
        ) : (
          items.map((rev) => (
            <View
              key={rev.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.headerRow}>
                <Avatar name={rev.reviewerName} uri={rev.reviewerAvatarUrl} size={36} />
                <View style={styles.flex1}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    {rev.activityTitle ?? rev.reviewerName}
                  </Text>
                  <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                    {rev.reviewerName} · {formatDate(rev.createdAt)}
                  </Text>
                </View>
                <PillBadge label={`${rev.rating} ★`} tone="secondary" />
              </View>
              {rev.comment ? (
                <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                  {rev.comment}
                </Text>
              ) : null}
              {rev.kudosTags.length > 0 ? (
                <View style={styles.kudosRow}>
                  {rev.kudosTags.map((tag) => (
                    <PillBadge key={tag} label={formatKudosLabel(tag)} tone="neutral" />
                  ))}
                </View>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: { padding: 16, borderWidth: 1, gap: 10 },
  kudosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex1: { flex: 1, gap: 2 },
});
