import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PaidExperienceItem } from '../../src/features/social/api/phase23Api';
import { useExperiencesQuery } from '../../src/features/social/hooks/usePhase23';
import { RazorpayCheckoutModal } from '../../src/features/bookings/components/RazorpayCheckoutModal';
import {
  Avatar,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function PaidExperiencesScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();

  const query = useExperiencesQuery();
  const [selectedExp, setSelectedExp] = useState<PaidExperienceItem | null>(null);

  const items = query.data ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-experiences">
      <TopAppHeader
        variant="stickyBar"
        title="Curated Experiences"
        onBackPress={() => router.back()}
        rightSlot={
          <Button
            label="Bookings"
            iconName="confirmation_number"
            compact
            variant="secondary"
            onPress={() => router.push('/bookings' as Href)}
          />
        }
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
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No curated paid experiences right now"
            message="Explore free neighborhood plans across Pune or host a workshop."
            iconName="confirmation_number"
            primaryActionLabel="Explore Pune Plans"
            onPrimaryAction={() => router.navigate('/(tabs)/explore')}
          />
        ) : (
          <View style={styles.list}>
            {items.map((exp) => {
              const spotsLeft = Math.max(0, exp.maxParticipants - exp.joinedCount);
              return (
                <View
                  key={exp.id}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surfaceContainerLowest,
                      borderColor: colors.outlineVariant,
                      borderRadius: radii.xl,
                    },
                  ]}
                >
                  <View style={styles.topRow}>
                    <PillBadge label={exp.category.name} tone="secondary" />
                    <PillBadge
                      label={exp.costAmountInr ? `₹${exp.costAmountInr}` : exp.costLabel}
                      tone="primary"
                    />
                  </View>

                  <Pressable onPress={() => router.push(`/experiences/${exp.id}` as Href)}>
                    <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                      {exp.title}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {exp.venueName} · {exp.neighborhood.name} · {spotsLeft} spots left
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push(`/host/${exp.hostUserId}` as Href)}
                    style={styles.hostRow}
                  >
                    <Avatar name={exp.host.displayName} uri={exp.host.avatarUrl} size={28} />
                    <Text style={[getTextStyle('label-md', fontsLoaded), styles.hostName, { color: colors.onSurface }]}>
                      {exp.host.displayName}
                    </Text>
                    {exp.ratingAvg ? (
                      <PillBadge label={`${exp.ratingAvg.toFixed(1)} ★`} tone="neutral" iconName="star" />
                    ) : null}
                  </Pressable>

                  <View style={styles.actionRow}>
                    <Button
                      label="Details"
                      variant="secondary"
                      compact
                      onPress={() => router.push(`/experiences/${exp.id}` as Href)}
                    />
                    <Button
                      label={spotsLeft === 0 ? 'Sold out' : `Book seat · ₹${exp.costAmountInr ?? 0}`}
                      iconName="credit_card"
                      disabled={spotsLeft === 0}
                      onPress={() => setSelectedExp(exp)}
                      style={styles.bookBtn}
                      testID={`experience-book-${exp.id}`}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <RazorpayCheckoutModal
        visible={Boolean(selectedExp)}
        experience={selectedExp}
        onClose={() => setSelectedExp(null)}
        onConfirmed={(bookingId) => router.push(`/bookings/${bookingId}` as Href)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  list: { gap: 14 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hostName: { flex: 1 },
  actionRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  bookBtn: { flex: 1 },
});
