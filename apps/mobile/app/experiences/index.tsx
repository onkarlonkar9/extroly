import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PaymentMethod } from '@extroly/contracts';
import type { PaidExperienceItem } from '../../src/features/social/api/phase23Api';
import {
  useConfirmBookingMutation,
  useCreateBookingMutation,
  useExperiencesQuery,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  BottomSheet,
  Button,
  EmptyState,
  FilterChip,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const PAYMENT_METHODS: Array<{ method: PaymentMethod; label: string }> = [
  { method: 'UPI', label: 'UPI (GPay / PhonePe)' },
  { method: 'CARD', label: 'Card' },
  { method: 'NETBANKING', label: 'NetBanking' },
];

export default function PaidExperiencesScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useExperiencesQuery();
  const createOrder = useCreateBookingMutation();
  const confirmBooking = useConfirmBookingMutation();

  const [selectedExp, setSelectedExp] = useState<PaidExperienceItem | null>(null);
  const [seats, setSeats] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const items = query.data ?? [];
  const unitPrice = selectedExp?.costAmountInr ?? 0;
  const subtotal = unitPrice * seats;
  const fee = Math.round(subtotal * 0.05);
  const total = subtotal + fee;

  const completeBooking = async (simulateFailure = false) => {
    if (!selectedExp) return;
    setCheckoutError(null);
    try {
      const orderRes = await createOrder.mutateAsync({
        activityId: selectedExp.id,
        seats,
        paymentMethod,
      });
      const confirmed = await confirmBooking.mutateAsync({
        bookingId: orderRes.booking.id,
        simulateFailure,
      });
      if (confirmed.status === 'FAILED') {
        setCheckoutError('Payment was declined in sandbox mode. You can retry with another method.');
        return;
      }
      setSelectedExp(null);
      showToast({ message: `Booking ${confirmed.bookingCode} confirmed!` });
      router.push(`/bookings/${confirmed.id}` as Href);
    } catch {
      setCheckoutError('Could not complete checkout. Check available spots or connection.');
    }
  };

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

                  <Pressable onPress={() => router.push(`/activities/${exp.id}` as Href)}>
                    <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                      {exp.title}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {exp.venueName} · {exp.neighborhood.name} · {spotsLeft} spots left
                    </Text>
                  </Pressable>

                  <View style={styles.hostRow}>
                    <Avatar name={exp.host.displayName} uri={exp.host.avatarUrl} size={28} />
                    <Text style={[getTextStyle('label-md', fontsLoaded), styles.hostName, { color: colors.onSurface }]}>
                      {exp.host.displayName}
                    </Text>
                    {exp.ratingAvg ? (
                      <PillBadge label={`${exp.ratingAvg.toFixed(1)} ★`} tone="neutral" iconName="star" />
                    ) : null}
                  </View>

                  <Button
                    label={spotsLeft === 0 ? 'Sold out' : `Book seat · ₹${exp.costAmountInr ?? 0}`}
                    iconName="credit_card"
                    disabled={spotsLeft === 0}
                    onPress={() => {
                      setSeats(1);
                      setCheckoutError(null);
                      setSelectedExp(exp);
                    }}
                    testID={`experience-book-${exp.id}`}
                  />
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <BottomSheet
        visible={Boolean(selectedExp)}
        onClose={() => setSelectedExp(null)}
        title="Checkout Summary"
      >
        {selectedExp ? (
          <View style={styles.checkoutSheet}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              {selectedExp.title}
            </Text>
            <View style={styles.seatRow}>
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                Seats ({seats})
              </Text>
              <View style={styles.seatButtons}>
                {[1, 2, 3, 4].map((count) => (
                  <FilterChip
                    key={count}
                    label={`${count}`}
                    selected={seats === count}
                    onPress={() => setSeats(count)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.chipsWrap}>
              {PAYMENT_METHODS.map((pm) => (
                <FilterChip
                  key={pm.method}
                  label={pm.label}
                  selected={paymentMethod === pm.method}
                  onPress={() => setPaymentMethod(pm.method)}
                />
              ))}
            </View>

            <View style={[styles.summaryBox, { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg }]}>
              <View style={styles.priceLine}>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Tickets ({seats} × ₹{unitPrice})
                </Text>
                <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurface }]}>
                  ₹{subtotal}
                </Text>
              </View>
              <View style={styles.priceLine}>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Platform safety & GST fee (5%)
                </Text>
                <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurface }]}>
                  ₹{fee}
                </Text>
              </View>
              <View style={styles.priceLine}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Total payable
                </Text>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.primary }]}>
                  ₹{total}
                </Text>
              </View>
            </View>

            {checkoutError ? (
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
                {checkoutError}
              </Text>
            ) : null}

            <Button
              label={`Pay ₹${total} with ${paymentMethod}`}
              iconName="payments"
              fullWidth
              loading={createOrder.isPending || confirmBooking.isPending}
              onPress={() => void completeBooking(false)}
              testID="checkout-pay-submit"
            />
          </View>
        ) : null}
      </BottomSheet>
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
  checkoutSheet: { gap: 14, paddingBottom: 14 },
  seatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seatButtons: { flexDirection: 'row', gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryBox: { padding: 14, gap: 8 },
  priceLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
