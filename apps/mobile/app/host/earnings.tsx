import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useHostDashboardQuery,
  useRequestPayoutMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  Button,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function HostEarningsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useHostDashboardQuery();
  const requestPayout = useRequestPayoutMutation();
  const dash = query.data;

  const triggerPayout = async () => {
    try {
      const res = await requestPayout.mutateAsync();
      showToast({ message: `Payout request for ₹${res.amountInr} submitted.` });
    } catch {
      showToast({ message: 'Configure a payout destination with positive balance first.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-host-earnings">
      <TopAppHeader
        variant="stickyBar"
        title="Earnings & Payouts"
        onBackPress={() => router.back()}
        rightSlot={
          <Button
            label="Payout Setup"
            variant="tertiary"
            compact
            onPress={() => router.push('/host/payout-settings' as Href)}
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
        {query.isLoading || !dash ? (
          <SkeletonLoader variant="card" count={3} />
        ) : (
          <>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: colors.primaryContainer,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                Total Net Host Earnings
              </Text>
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                ₹{dash.netEarningsInr}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimaryContainer }]}>
                Gross Ticket Sales: ₹{dash.grossEarningsInr} · Platform Fee: ₹{dash.platformFeesInr}
              </Text>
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
              <View style={styles.rowBetween}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Settlement Wallet
                </Text>
                <PillBadge
                  label={`₹${dash.pendingPayoutInr} Ready`}
                  tone={dash.pendingPayoutInr > 0 ? 'success' : 'neutral'}
                />
              </View>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Settled to date: ₹{dash.settledPayoutInr}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurface }]}>
                Destination:{' '}
                {dash.payoutAccount
                  ? dash.payoutAccount.method === 'UPI'
                    ? `${dash.payoutAccount.upiId} (${dash.payoutAccount.accountHolderName})`
                    : `•••• ${dash.payoutAccount.bankAccountLast4} (${dash.payoutAccount.bankIfsc})`
                  : 'No payout destination saved'}
              </Text>
              <View style={styles.actions}>
                <Button
                  label="Request Payout"
                  iconName="payments"
                  disabled={dash.pendingPayoutInr <= 0 || !dash.payoutAccount}
                  loading={requestPayout.isPending}
                  onPress={() => void triggerPayout()}
                  testID="host-earnings-request-payout"
                />
                <Button
                  label="Update Destination"
                  variant="secondary"
                  onPress={() => router.push('/host/payout-settings' as Href)}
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
                Payout History ({dash.recentPayouts.length})
              </Text>
              {dash.recentPayouts.length === 0 ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Settled payouts and bank UTR numbers will appear here.
                </Text>
              ) : (
                dash.recentPayouts.map((payout) => (
                  <View key={payout.id} style={styles.ledgerRow}>
                    <View style={styles.flex1}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        ₹{payout.netAmountInr}
                      </Text>
                      <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                        {formatShortDate(payout.createdAt)}
                        {payout.referenceUtr ? ` · UTR ${payout.referenceUtr}` : ''}
                      </Text>
                    </View>
                    <PillBadge
                      label={payout.status}
                      tone={payout.status === 'SETTLED' ? 'success' : 'warning'}
                    />
                  </View>
                ))
              )}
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
                Recent Ticket Transactions ({dash.recentBookings.length})
              </Text>
              {dash.recentBookings.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.push(`/host/guests/${b.activityId}` as Href)}
                  style={styles.ledgerRow}
                >
                  <View style={styles.flex1}>
                    <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                      {b.activityTitle}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {b.bookingCode} · {b.seats} seats · ₹{b.subtotalInr}
                    </Text>
                  </View>
                  <PillBadge
                    label={b.status}
                    tone={b.status === 'CONFIRMED' ? 'success' : 'neutral'}
                  />
                </Pressable>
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
  content: { padding: 16, gap: 16 },
  heroCard: { padding: 20, gap: 6 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  flex1: { flex: 1, gap: 2 },
});
