import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCheckInHostGuestMutation,
  useHostGuestsQuery,
} from '../../../src/features/social/hooks/usePhase23';
import {
  Avatar,
  Button,
  EmptyState,
  FilterChip,
  PillBadge,
  SearchBar,
  SkeletonLoader,
  TopAppHeader,
} from '../../../src/shared/components';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type GuestFilter = 'all' | 'pending' | 'checked_in';

export default function HostGuestListScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const params = useLocalSearchParams<{ activityId?: string | string[] }>();
  const activityId = Array.isArray(params.activityId)
    ? (params.activityId[0] ?? '')
    : (params.activityId ?? '');

  const query = useHostGuestsQuery(activityId);
  const checkIn = useCheckInHostGuestMutation(activityId);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GuestFilter>('all');

  const guests = query.data ?? [];
  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (filter === 'checked_in' && !g.checkedInAt) return false;
      if (filter === 'pending' && Boolean(g.checkedInAt)) return false;
      if (!q) return true;
      return (
        g.displayName.toLowerCase().includes(q) ||
        g.checkinCode.toLowerCase().includes(q) ||
        (g.bookingCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [guests, filter, search]);

  const checkedCount = guests.filter((g) => Boolean(g.checkedInAt)).length;

  const handleCheckIn = async (userId: string, name: string) => {
    try {
      await checkIn.mutateAsync(userId);
      showToast({ message: `${name} checked in!` });
    } catch {
      showToast({ message: 'Could not update check-in status right now.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-host-guests">
      <TopAppHeader
        variant="stickyBar"
        title="Guest List & Check-in"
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
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Confirmed Roster ({guests.length})
            </Text>
            <PillBadge
              label={`${checkedCount}/${guests.length} Checked In`}
              tone={checkedCount > 0 ? 'success' : 'secondary'}
              iconName="how_to_reg"
            />
          </View>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search guest, booking ID or check-in code"
          />
          <View style={styles.chipRow}>
            <FilterChip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
            <FilterChip
              label="Awaiting"
              selected={filter === 'pending'}
              onPress={() => setFilter('pending')}
            />
            <FilterChip
              label="Checked In"
              selected={filter === 'checked_in'}
              onPress={() => setFilter('checked_in')}
            />
          </View>
        </View>

        {query.isLoading ? (
          <SkeletonLoader variant="listRow" count={4} />
        ) : filteredGuests.length === 0 ? (
          <EmptyState
            title="No matching guests"
            message="Confirmed attendees and paid ticket holders will appear here."
            iconName="groups"
          />
        ) : (
          filteredGuests.map((guest) => (
            <View
              key={guest.userId}
              style={[
                styles.guestCard,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Avatar name={guest.displayName} uri={guest.avatarUrl} size={44} />
              <View style={styles.guestCopy}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {guest.displayName}
                </Text>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Code: {guest.checkinCode} · {guest.seats} seat{guest.seats === 1 ? '' : 's'}
                  {guest.bookingCode ? ` · ${guest.bookingCode}` : ''}
                </Text>
                {guest.totalAmountInr > 0 ? (
                  <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
                    Paid ₹{guest.totalAmountInr} · {guest.bookingStatus ?? 'CONFIRMED'}
                  </Text>
                ) : null}
              </View>
              {guest.checkedInAt ? (
                <PillBadge label="Arrived" tone="success" iconName="check_circle" />
              ) : (
                <Button
                  label="Check In"
                  compact
                  loading={checkIn.isPending}
                  onPress={() => void handleCheckIn(guest.userId, guest.displayName)}
                  testID={`host-checkin-${guest.userId}`}
                />
              )}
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
  summaryCard: { padding: 16, borderWidth: 1, gap: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  guestCard: { padding: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  guestCopy: { flex: 1, gap: 2 },
});
