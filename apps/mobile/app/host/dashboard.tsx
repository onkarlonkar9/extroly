import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PayoutMethod } from '@extroly/contracts';
import {
  useHostDashboardQuery,
  useRequestPayoutMutation,
  useUpsertPayoutAccountMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  BottomSheet,
  Button,
  FilterChip,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function HostDashboardScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useHostDashboardQuery();
  const saveAccount = useUpsertPayoutAccountMutation();
  const requestPayout = useRequestPayoutMutation();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [method, setMethod] = useState<PayoutMethod>('UPI');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankLast4, setBankLast4] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  const dash = query.data;

  const submitAccount = async () => {
    try {
      await saveAccount.mutateAsync({
        method,
        accountHolderName: accountHolderName.trim(),
        ...(method === 'UPI' ? { upiId: upiId.trim() } : { bankAccountLast4: bankLast4.trim(), bankIfsc: bankIfsc.trim() }),
      });
      setSheetVisible(false);
      showToast({ message: 'Payout destination updated.' });
    } catch {
      showToast({ message: 'Check payout account fields and try again.' });
    }
  };

  const triggerPayout = async () => {
    try {
      const res = await requestPayout.mutateAsync();
      showToast({ message: `Payout of ₹${res.amountInr} initiated.` });
    } catch {
      showToast({ message: 'Ensure payout details are configured and balance is positive.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-host-dashboard">
      <TopAppHeader
        variant="stickyBar"
        title="Host Dashboard"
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
        {query.isLoading || !dash ? (
          <SkeletonLoader variant="card" count={4} />
        ) : (
          <>
            <View style={styles.metricsGrid}>
              <Metric label="Hosted Plans" value={String(dash.totalHostedPlans)} />
              <Metric label="Total Guests" value={String(dash.totalAttendees)} />
              <Metric label="Rating" value={dash.ratingAvg ? `${dash.ratingAvg.toFixed(1)} ★` : 'New'} />
              <Metric label="Net Earnings" value={`₹${dash.netEarningsInr}`} highlight />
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
                Host Studio Tools
              </Text>
              <View style={styles.btnRow}>
                <Button
                  label="Create Experience"
                  iconName="add"
                  compact
                  onPress={() => router.push('/host/experiences/create' as Href)}
                  testID="host-nav-create"
                />
                <Button
                  label="Schedules"
                  iconName="calendar_today"
                  variant="secondary"
                  compact
                  onPress={() => router.push('/host/schedules' as Href)}
                  testID="host-nav-schedules"
                />
                <Button
                  label="Earnings"
                  iconName="payments"
                  variant="secondary"
                  compact
                  onPress={() => router.push('/host/earnings' as Href)}
                  testID="host-nav-earnings"
                />
                <Button
                  label="Payout Settings"
                  iconName="settings"
                  variant="secondary"
                  compact
                  onPress={() => router.push('/host/payout-settings' as Href)}
                  testID="host-nav-payout-settings"
                />
              </View>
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
              <View style={styles.cardHeader}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Payouts & Settlement
                </Text>
                {dash.verifiedHostBadge ? <PillBadge label="Verified Host" tone="success" iconName="verified" /> : null}
              </View>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Pending settleable: ₹{dash.pendingPayoutInr} · Settled: ₹{dash.settledPayoutInr}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurface }]}>
                Destination:{' '}
                {dash.payoutAccount
                  ? dash.payoutAccount.method === 'UPI'
                    ? `${dash.payoutAccount.upiId} (${dash.payoutAccount.accountHolderName})`
                    : `•••• ${dash.payoutAccount.bankAccountLast4} (${dash.payoutAccount.bankIfsc})`
                  : 'Not configured yet'}
              </Text>
              <View style={styles.btnRow}>
                <Button
                  label={dash.payoutAccount ? 'Edit payout method' : 'Add UPI / Bank'}
                  variant="secondary"
                  compact
                  onPress={() => router.push('/host/payout-settings' as Href)}
                  testID="host-payout-setup"
                />
                <Button
                  label="Quick Edit"
                  variant="tertiary"
                  compact
                  onPress={() => setSheetVisible(true)}
                />
                <Button
                  label="Request Payout"
                  compact
                  disabled={dash.pendingPayoutInr <= 0 || !dash.payoutAccount}
                  loading={requestPayout.isPending}
                  onPress={() => void triggerPayout()}
                />
              </View>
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
                Recent Experience Bookings ({dash.recentBookings.length})
              </Text>
              {dash.recentBookings.length === 0 ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Host a paid experience to track bookings and payouts here.
                </Text>
              ) : (
                dash.recentBookings.slice(0, 6).map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => router.push(`/host/guests/${b.activityId}` as Href)}
                    style={[styles.listLine, { borderBottomColor: colors.outlineVariant }]}
                  >
                    <View style={styles.listCopy}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        {b.activityTitle}
                      </Text>
                      <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                        {b.bookingCode} · {b.seats} seats · ₹{b.subtotalInr} · Tap for Guest List
                      </Text>
                    </View>
                    <PillBadge label={b.status} tone={b.status === 'CONFIRMED' ? 'success' : 'neutral'} />
                    <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Payout Destination"
      >
        <View style={styles.sheetForm}>
          <View style={styles.btnRow}>
            <FilterChip label="UPI ID" selected={method === 'UPI'} onPress={() => setMethod('UPI')} />
            <FilterChip label="Bank Account" selected={method === 'BANK_ACCOUNT'} onPress={() => setMethod('BANK_ACCOUNT')} />
          </View>
          <TextInputField
            label="Account holder name"
            placeholder="Aarav Mehta"
            value={accountHolderName}
            onChangeText={setAccountHolderName}
          />
          {method === 'UPI' ? (
            <TextInputField
              label="UPI ID"
              placeholder="name@okicici"
              value={upiId}
              onChangeText={setUpiId}
              autoCapitalize="none"
            />
          ) : (
            <>
              <TextInputField
                label="Account last 4 digits"
                placeholder="4321"
                value={bankLast4}
                onChangeText={setBankLast4}
                maxLength={4}
              />
              <TextInputField
                label="IFSC code"
                placeholder="HDFC0001234"
                value={bankIfsc}
                onChangeText={setBankIfsc}
                autoCapitalize="characters"
              />
            </>
          )}
          <Button
            label="Save Payout Account"
            fullWidth
            loading={saveAccount.isPending}
            onPress={() => void submitAccount()}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

function Metric({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <View
      style={[
        styles.metricBox,
        {
          backgroundColor: colors.surfaceContainerLowest,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
    >
      <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: highlight ? colors.primary : colors.onSurface }]}>
        {value}
      </Text>
      <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricBox: { width: '48%', padding: 16, borderWidth: 1, gap: 4 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  listLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  listCopy: { flex: 1, gap: 2 },
  sheetForm: { gap: 12, paddingBottom: 14 },
});
