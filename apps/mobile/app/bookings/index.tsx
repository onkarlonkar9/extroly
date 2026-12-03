import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMyBookingsQuery } from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function bookingTone(status: string) {
  switch (status) {
    case 'CONFIRMED':
      return 'success' as const;
    case 'FAILED':
      return 'error' as const;
    case 'REFUNDED':
    case 'REFUND_REQUESTED':
      return 'warning' as const;
    default:
      return 'neutral' as const;
  }
}

export default function MyBookingsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const query = useMyBookingsQuery();
  const bookings = query.data ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-bookings">
      <TopAppHeader
        variant="stickyBar"
        title="My Bookings"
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
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={4} />
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No paid bookings yet"
            message="Book workshops, trails, and curated Pune experiences to view your passes here."
            iconName="confirmation_number"
            primaryActionLabel="Browse Experiences"
            onPrimaryAction={() => router.push('/experiences' as Href)}
          />
        ) : (
          <View style={styles.list}>
            {bookings.map((booking) => (
              <Pressable
                key={booking.id}
                onPress={() => router.push(`/bookings/${booking.id}` as Href)}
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
                  <PillBadge label={booking.bookingCode} tone="secondary" />
                  <PillBadge label={booking.status} tone={bookingTone(booking.status)} />
                </View>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {booking.activityTitle}
                </Text>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  {booking.venueName} · {booking.seats} {booking.seats === 1 ? 'seat' : 'seats'} · ₹{booking.totalAmountInr}
                </Text>
                <View style={styles.footerRow}>
                  <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
                    View receipt & pass
                  </Text>
                  <AppIcon name="chevron_right" size={18} color={colors.primary} />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  list: { gap: 12 },
  card: { padding: 16, borderWidth: 1, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
});
