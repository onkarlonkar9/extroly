import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RazorpayCheckoutModal } from '../../src/features/bookings/components/RazorpayCheckoutModal';
import {
  useBookingQuery,
  useExperienceDetailQuery,
  useRequestRefundMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  BottomSheet,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function BookingReceiptScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const bookingId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useBookingQuery(bookingId);
  const booking = query.data;
  const expDetail = useExperienceDetailQuery(booking?.activityId ?? '');
  const refundMutation = useRequestRefundMutation(bookingId);
  const [refundSheetVisible, setRefundSheetVisible] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reason, setReason] = useState('');

  const submitRefund = async () => {
    if (reason.trim().length < 4) {
      showToast({ message: 'Please include a short reason for your refund.' });
      return;
    }
    try {
      const updatedBooking = await refundMutation.mutateAsync({ reason: reason.trim() });
      setRefundSheetVisible(false);
      showToast({
        message:
          updatedBooking.status === 'REFUNDED'
            ? 'Refund processed.'
            : updatedBooking.providerRefundStatus === 'PENDING'
              ? 'Refund requested. Razorpay is still processing it.'
              : 'Refund request submitted.',
      });
    } catch {
      showToast({ message: 'Could not process refund right now.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-booking-receipt">
      <TopAppHeader
        variant="stickyBar"
        title="Booking Receipt"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={2} />
        ) : !booking ? (
          <EmptyState
            title="Booking not found"
            message="Check My Bookings to view your confirmed passes."
            iconName="confirmation_number"
            primaryActionLabel="My Bookings"
            onPrimaryAction={() => router.replace('/bookings' as Href)}
          />
        ) : (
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
            <View style={styles.headerRow}>
              <PillBadge label={booking.bookingCode} tone="secondary" />
              <PillBadge
                label={booking.status}
                tone={booking.status === 'CONFIRMED' ? 'success' : 'warning'}
              />
            </View>

            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {booking.activityTitle}
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              {booking.venueName}
            </Text>

            <View style={[styles.breakdown, { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg }]}>
              <Row label="Seats" value={`${booking.seats}`} />
              <Row label="Ticket subtotal" value={`₹${booking.subtotalInr}`} />
              <Row label="Platform fee" value={`₹${booking.platformFeeInr}`} />
              <Row label="Total paid" value={`₹${booking.totalAmountInr}`} highlight />
              <Row label="Method" value={`${booking.paymentProvider} · ${booking.paymentMethod}`} />
              <Row label="Refund policy" value={booking.refundPolicy.replace('_', ' ')} />
              {booking.refundAmountInr !== null ? (
                <Row label="Refund amount" value={`₹${booking.refundAmountInr}`} />
              ) : null}
              {booking.status === 'REFUND_REQUESTED' ? (
                <Row
                  label="Provider refund"
                  value={
                    booking.providerRefundStatus === 'PENDING'
                      ? 'Processing'
                      : booking.providerRefundStatus === 'FAILED'
                        ? 'Failed — retry available'
                        : 'Needs manual reconciliation'
                  }
                />
              ) : null}
            </View>

            {booking.status === 'CONFIRMED' ? (
              <View style={styles.actions}>
                <Button
                  label="Open Check-in Pass"
                  iconName="qr_code_2"
                  fullWidth
                  onPress={() => router.push(`/activities/${booking.activityId}/check-in` as Href)}
                />
                <Button
                  label="Cancel & Request Refund"
                  variant="secondary"
                  fullWidth
                  onPress={() => setRefundSheetVisible(true)}
                  testID="booking-refund-open"
                />
              </View>
            ) : booking.status === 'REFUND_REQUESTED' && booking.providerRefundStatus === 'FAILED' ? (
              <View style={styles.actions}>
                <Button
                  label="Retry Refund"
                  variant="secondary"
                  fullWidth
                  onPress={() => setRefundSheetVisible(true)}
                />
              </View>
            ) : booking.status === 'PENDING_PAYMENT' || booking.status === 'FAILED' ? (
              <View style={styles.actions}>
                <Button
                  label={booking.status === 'FAILED' ? 'Retry Checkout' : 'Complete Payment'}
                  iconName="payments"
                  fullWidth
                  loading={expDetail.isLoading}
                  onPress={() => setCheckoutOpen(true)}
                  testID="booking-retry-checkout"
                />
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      <RazorpayCheckoutModal
        visible={checkoutOpen}
        experience={expDetail.data?.experience ?? null}
        onClose={() => setCheckoutOpen(false)}
        onConfirmed={() => {
          setCheckoutOpen(false);
          void query.refetch();
        }}
      />

      <BottomSheet
        visible={refundSheetVisible}
        onClose={() => setRefundSheetVisible(false)}
        title={booking?.providerRefundStatus === 'FAILED' ? 'Retry Refund' : 'Request Refund'}
      >
        <View style={styles.refundForm}>
          <TextInputField
            label="Reason for cancellation"
            placeholder="Schedule change or emergency"
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={300}
            testID="booking-refund-reason"
          />
          <Button
            label="Confirm Cancellation"
            variant="destructive"
            fullWidth
            loading={refundMutation.isPending}
            onPress={() => void submitRefund()}
            testID="booking-refund-submit"
          />
        </View>
      </BottomSheet>
    </View>
  );
}

function Row({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.rowLine}>
      <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        {label}
      </Text>
      <Text
        style={[
          getTextStyle(highlight ? 'title-sm' : 'label-md', fontsLoaded),
          { color: highlight ? colors.primary : colors.onSurface },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 20, borderWidth: 1, gap: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  breakdown: { padding: 14, gap: 8 },
  rowLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { gap: 10 },
  refundForm: { gap: 14, paddingBottom: 14 },
});
