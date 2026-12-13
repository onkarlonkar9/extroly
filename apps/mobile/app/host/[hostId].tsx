import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHostPublicProfileQuery } from '../../src/features/social/hooks/usePhase23';
import {
  Avatar,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export default function HostPublicProfileScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const params = useLocalSearchParams<{ hostId?: string | string[] }>();
  const hostId = firstParam(params.hostId);

  const query = useHostPublicProfileQuery(hostId);
  const data = query.data;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-host-profile">
      <TopAppHeader
        variant="stickyBar"
        title="Host Profile"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : !data ? (
          <EmptyState
            title="Host not found"
            message="This host profile is currently unavailable."
            iconName="person"
          />
        ) : (
          <>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Avatar name={data.host.displayName} uri={data.host.avatarUrl} size={80} />
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
                {data.host.displayName}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                {data.host.neighborhoodName ?? 'Pune'} · {data.host.hostedCompletedCount} hosted
                {data.host.ratingAvg ? ` · ${data.host.ratingAvg.toFixed(1)} ★ (${data.host.reviewCount})` : ''}
              </Text>
              <View style={styles.badgesRow}>
                {data.host.verifiedHostBadge ? (
                  <PillBadge label="Verified Host" tone="success" iconName="verified" />
                ) : null}
                {data.host.isVerifiedIdentity ? (
                  <PillBadge label="KYC Verified" tone="secondary" iconName="verified_user" />
                ) : null}
              </View>
              {data.host.bio ? (
                <Text
                  style={[
                    getTextStyle('body-md', fontsLoaded),
                    styles.centered,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {data.host.bio}
                </Text>
              ) : null}
            </View>

            <View style={styles.section}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Hosted Experiences ({data.experiences.length})
              </Text>
              {data.experiences.length === 0 ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  No upcoming paid workshops scheduled right now.
                </Text>
              ) : (
                data.experiences.map((exp) => (
                  <Pressable
                    key={exp.id}
                    onPress={() => router.push(`/experiences/${exp.id}` as Href)}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: colors.surfaceContainerLow,
                        borderColor: colors.outlineVariant,
                        borderRadius: radii.lg,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface, flex: 1 }]}>
                        {exp.title}
                      </Text>
                      <PillBadge label={`₹${exp.costAmountInr ?? 0}`} tone="primary" />
                    </View>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {exp.venueName} · {exp.maxParticipants - exp.joinedCount} spots left
                    </Text>
                  </Pressable>
                ))
              )}
            </View>

            <View style={styles.section}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Attendee Reviews ({data.reviews.length})
              </Text>
              {data.reviews.map((rev) => (
                <View
                  key={rev.id}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.lg,
                    },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                      {rev.reviewerName} · {rev.activityTitle}
                    </Text>
                    <PillBadge label={`${rev.rating} ★`} tone="secondary" />
                  </View>
                  {rev.comment ? (
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {rev.comment}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 18 },
  heroCard: { borderWidth: 1, padding: 20, alignItems: 'center', gap: 8 },
  badgesRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  section: { gap: 10 },
  itemCard: { borderWidth: 1, padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
