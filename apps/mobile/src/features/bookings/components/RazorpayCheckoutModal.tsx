import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import type { ExperienceSessionDto, PaymentMethod } from '@extroly/contracts';
import type { PaidExperienceItem } from '../../social/api/phase23Api';
import {
  useConfirmBookingMutation,
  useCreateBookingMutation,
} from '../../social/hooks/usePhase23';
import { BottomSheet, Button, FilterChip, PillBadge, TextInputField } from '../../../shared/components';
import { useToastStore } from '../../../shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../shared/theme';

const PAYMENT_METHODS: Array<{ method: PaymentMethod; label: string }> = [
  { method: 'UPI', label: 'UPI (GPay / PhonePe)' },
  { method: 'CARD', label: 'Card' },
  { method: 'NETBANKING', label: 'NetBanking' },
];

export interface RazorpayCheckoutModalProps {
  visible: boolean;
  experience: PaidExperienceItem | null;
  selectedSession?: ExperienceSessionDto | null;
  onClose: () => void;
  onConfirmed: (bookingId: string) => void;
}

export function RazorpayCheckoutModal({
  visible,
  experience,
  selectedSession = null,
  onClose,
  onConfirmed,
}: RazorpayCheckoutModalProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const createOrder = useCreateBookingMutation();
  const confirmBooking = useConfirmBookingMutation();

  const [seats, setSeats] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [livePendingOrder, setLivePendingOrder] = useState<{
    bookingId: string;
    orderId: string;
  } | null>(null);
  const [rzpPaymentIdInput, setRzpPaymentIdInput] = useState('');
  const [rzpSignatureInput, setRzpSignatureInput] = useState('');

  const unitPrice = selectedSession?.priceInr ?? experience?.costAmountInr ?? 0;
  const subtotal = unitPrice * seats;
  const fee = Math.round(subtotal * 0.05);
  const total = subtotal + fee;

  const resetAndClose = () => {
    setCheckoutError(null);
    setLivePendingOrder(null);
    setRzpPaymentIdInput('');
    setRzpSignatureInput('');
    onClose();
  };

  const openWebRazorpay = async (opts: {
    bookingId: string;
    orderId: string;
    amountPaise: number;
    keyId: string;
    title: string;
  }): Promise<boolean> => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    type RzpConstructor = new (options: Record<string, unknown>) => { open: () => void };
    const win = window as unknown as { Razorpay?: RzpConstructor };
    const RazorpayCtor = win.Razorpay;
    if (!RazorpayCtor) return false;

    await new Promise<void>((resolve, reject) => {
      const instance = new RazorpayCtor({
        key: opts.keyId,
        amount: opts.amountPaise,
        currency: 'INR',
        name: 'EXTROLY Pune',
        description: opts.title,
        order_id: opts.orderId,
        handler: async (resp: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const confirmed = await confirmBooking.mutateAsync({
              bookingId: opts.bookingId,
              providerOrderId: resp.razorpay_order_id,
              providerPaymentId: resp.razorpay_payment_id,
              providerSignature: resp.razorpay_signature,
            });
            showToast({ message: `Booking ${confirmed.bookingCode} confirmed!` });
            resetAndClose();
            onConfirmed(confirmed.id);
            resolve();
          } catch (error) {
            reject(error);
          }
        },
        modal: {
          ondismiss: () => reject(new Error('Checkout closed before payment completed.')),
        },
      });
      instance.open();
    });
    return true;
  };

  const startPayment = async (simulateFailure = false) => {
    if (!experience) return;
    setCheckoutError(null);
    try {
      const orderRes = await createOrder.mutateAsync({
        activityId: experience.id,
        ...(selectedSession ? { sessionId: selectedSession.id } : {}),
        seats,
        paymentMethod,
      });

      if (orderRes.razorpayOrder.mode === 'razorpay' && orderRes.razorpayOrder.orderId) {
        const openedWeb = await openWebRazorpay({
          bookingId: orderRes.booking.id,
          orderId: orderRes.razorpayOrder.orderId,
          amountPaise: orderRes.razorpayOrder.amountPaise,
          keyId: orderRes.razorpayOrder.keyId,
          title: experience.title,
        });
        if (openedWeb) return;

        setLivePendingOrder({
          bookingId: orderRes.booking.id,
          orderId: orderRes.razorpayOrder.orderId,
        });
        return;
      }

      const confirmed = await confirmBooking.mutateAsync({
        bookingId: orderRes.booking.id,
        simulateFailure,
      });
      if (confirmed.status === 'FAILED') {
        setCheckoutError('Payment declined in sandbox mode. Try again or pick another method.');
        return;
      }
      showToast({ message: `Booking ${confirmed.bookingCode} confirmed!` });
      resetAndClose();
      onConfirmed(confirmed.id);
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : 'Could not complete checkout. Check available spots or connection.',
      );
    }
  };

  const confirmLiveOrderSignature = async () => {
    if (!livePendingOrder || !rzpPaymentIdInput.trim() || !rzpSignatureInput.trim()) {
      setCheckoutError('Enter the Razorpay payment ID and HMAC signature from your gateway receipt.');
      return;
    }
    setCheckoutError(null);
    try {
      const confirmed = await confirmBooking.mutateAsync({
        bookingId: livePendingOrder.bookingId,
        providerOrderId: livePendingOrder.orderId,
        providerPaymentId: rzpPaymentIdInput.trim(),
        providerSignature: rzpSignatureInput.trim(),
      });
      showToast({ message: `Booking ${confirmed.bookingCode} verified & confirmed!` });
      resetAndClose();
      onConfirmed(confirmed.id);
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : 'Razorpay signature verification failed.',
      );
    }
  };

  return (
    <BottomSheet visible={visible} onClose={resetAndClose} title="Checkout Summary">
      {experience ? (
        <View style={styles.checkoutSheet}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            {experience.title}
          </Text>
          {selectedSession ? (
            <PillBadge label={`Session: ${selectedSession.title}`} tone="secondary" />
          ) : null}

          {livePendingOrder ? (
            <View style={styles.liveBox}>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Order {livePendingOrder.orderId} initialized on Razorpay. Confirm the completed
                gateway payment ID and HMAC signature below:
              </Text>
              <TextInputField
                label="Razorpay Payment ID"
                placeholder="pay_..."
                value={rzpPaymentIdInput}
                onChangeText={setRzpPaymentIdInput}
                autoCapitalize="none"
              />
              <TextInputField
                label="Razorpay Signature"
                placeholder="hmac_sha256 signature"
                value={rzpSignatureInput}
                onChangeText={setRzpSignatureInput}
                autoCapitalize="none"
              />
              {checkoutError ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
                  {checkoutError}
                </Text>
              ) : null}
              <Button
                label="Verify & Confirm Booking"
                iconName="verified_user"
                fullWidth
                loading={confirmBooking.isPending}
                onPress={() => void confirmLiveOrderSignature()}
              />
            </View>
          ) : (
            <>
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

              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
                ]}
              >
                <View style={styles.priceLine}>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    Tickets ({seats} × ₹{unitPrice})
                  </Text>
                  <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurface }]}>
                    ₹{subtotal}
                  </Text>
                </View>
                <View style={styles.priceLine}>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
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
                onPress={() => void startPayment(false)}
                testID="checkout-pay-submit"
              />
            </>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  checkoutSheet: { gap: 14, paddingBottom: 14 },
  liveBox: { gap: 12 },
  seatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seatButtons: { flexDirection: 'row', gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryBox: { padding: 14, gap: 8 },
  priceLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
