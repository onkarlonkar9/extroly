import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ExperienceSessionDto } from '@extroly/contracts';
import { useExperienceDetailQuery } from '../../src/features/social/hooks/usePhase23';
import { RazorpayCheckoutModal } from '../../src/features/bookings/components/RazorpayCheckoutModal';
import {
  AppIcon,
  Avatar,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function formatDateTime(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export default function ExperienceDetailScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = firstParam(params.id);

  const query = useExperienceDetailQuery(activityId);
  const [selectedSession, setSelectedSession] = useState<ExperienceSessionDto | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const exp = query.data?.experience ?? null;
  const sessions = query.data?.sessions ?? [];
  const reviews = query.data?.reviews ?? [];

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-experience-detail"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Experience Details"
        onBackPress={() => router.back()}
        rightSlot={
          exp ? (
            <Button
              label="Full plan"
              variant="tertiary"
              compact
              onPress={() => router.push(`/activities/${exp.id}` as Href)}
            />
          ) : null
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : !exp ? (
          <EmptyState
            title="Experience unavailable"
            message="This curated Pune experience may have ended or reached capacity."
            iconName="confirmation_number"
            primaryActionLabel="Browse Experiences"
            onPrimaryAction={() => router.replace('/experiences' as Href)}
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
              <View style={styles.badgeRow}>
                <PillBadge label={exp.category.name} tone="secondary" />
                <PillBadge label={`₹${exp.costAmountInr ?? 0} / seat`} tone="primary" />
              </View>
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
                {exp.title}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                {exp.venueName} · {exp.neighborhood.name} ·{' '}
                {Math.max(0, exp.maxParticipants - exp.joinedCount)} spots left
              </Text>
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.secondary }]}>
                Refund Policy: {exp.refundPolicy.replace('_', ' ')}
              </Text>

              <Pressable
                onPress={() => router.push(`/host/${exp.hostUserId}` as Href)}
                style={[
                  styles.hostCard,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
                ]}
              >
                <Avatar name={exp.host.displayName} uri={exp.host.avatarUrl} size={44} />
                <View style={styles.hostCopy}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    Hosted by {exp.host.displayName}
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {exp.ratingAvg ? `${exp.ratingAvg.toFixed(1)} ★ (${exp.reviewCount})` : 'Curated host'} · Tap to view profile
                  </Text>
                </View>
                <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>

            {sessions.length > 0 ? (
              <View style={styles.section}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Upcoming Sessions ({sessions.length})
                </Text>
                {sessions.map((session) => {
                  const selected = selectedSession?.id === session.id;
                  const seatsLeft = Math.max(0, session.capacity - session.bookedCount);
                  return (
                    <Pressable
                      key={session.id}
                      onPress={() => setSelectedSession(selected ? null : session)}
                      style={[
                        styles.sessionCard,
                        {
                          backgroundColor: selected
                            ? colors.secondaryContainer
                            : colors.surfaceContainerLow,
                          borderColor: selected ? colors.primary : colors.outlineVariant,
                          borderRadius: radii.lg,
                        },
                      ]}
                    >
                      <View style={styles.sessionTop}>
                        <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                          {session.title}
                        </Text>
                        <PillBadge label={`₹${session.priceInr}`} tone="primary" />
                      </View>
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {formatDateTime(session.startTime)} · {seatsLeft} seats available
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Guest Reviews ({reviews.length})
              </Text>
              {reviews.length === 0 ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  No reviews yet — be the first attendee to leave feedback.
                </Text>
              ) : (
                reviews.map((rev) => (
                  <View
                    key={rev.id}
                    style={[
                      styles.reviewCard,
                      {
                        backgroundColor: colors.surfaceContainerLow,
                        borderColor: colors.outlineVariant,
                        borderRadius: radii.lg,
                      },
                    ]}
                  >
                    <View style={styles.sessionTop}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        {rev.reviewerName}
                      </Text>
                      <PillBadge label={`${rev.rating} ★`} tone="secondary" />
                    </View>
                    {rev.comment ? (
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {rev.comment}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </View>

            <Button
              label={`Book Seat · ₹${selectedSession?.priceInr ?? exp.costAmountInr ?? 0}`}
              iconName="credit_card"
              fullWidth
              onPress={() => setCheckoutOpen(true)}
              testID="experience-detail-book-btn"
            />
          </>
        )}
      </ScrollView>

      <RazorpayCheckoutModal
        visible={checkoutOpen}
        experience={exp}
        selectedSession={selectedSession}
        onClose={() => setCheckoutOpen(false)}
        onConfirmed={(bookingId) => router.push(`/bookings/${bookingId}` as Href)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 18 },
  heroCard: { borderWidth: 1, padding: 16, gap: 10 },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hostCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    marginTop: 4,
  },
  hostCopy: { flex: 1, gap: 2 },
  section: { gap: 10 },
  sessionCard: { borderWidth: 1, padding: 14, gap: 4 },
  sessionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewCard: { borderWidth: 1, padding: 14, gap: 6 },
});
