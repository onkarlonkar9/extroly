import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PayoutMethod } from '@extroly/contracts';
import {
  useHostDashboardQuery,
  useUpsertPayoutAccountMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Button,
  FilterChip,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function HostPayoutSettingsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useHostDashboardQuery();
  const saveAccount = useUpsertPayoutAccountMutation();
  const existing = query.data?.payoutAccount ?? null;

  const [method, setMethod] = useState<PayoutMethod>('UPI');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankLast4, setBankLast4] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  useEffect(() => {
    if (!existing) return;
    setMethod(existing.method);
    setAccountHolderName(existing.accountHolderName);
    setUpiId(existing.upiId ?? '');
    setBankLast4(existing.bankAccountLast4 ?? '');
    setBankIfsc(existing.bankIfsc ?? '');
  }, [existing]);

  const handleSave = async () => {
    if (accountHolderName.trim().length < 2) {
      showToast({ message: 'Enter the full account holder name.' });
      return;
    }
    if (method === 'UPI' && !upiId.includes('@')) {
      showToast({ message: 'Enter a valid UPI ID (example: name@okaxis).' });
      return;
    }
    if (method === 'BANK_ACCOUNT' && (!/^\d{4}$/.test(bankLast4.trim()) || bankIfsc.trim().length < 8)) {
      showToast({ message: 'Enter valid bank last 4 digits and IFSC code.' });
      return;
    }
    try {
      await saveAccount.mutateAsync({
        method,
        accountHolderName: accountHolderName.trim(),
        ...(method === 'UPI'
          ? { upiId: upiId.trim() }
          : { bankAccountLast4: bankLast4.trim(), bankIfsc: bankIfsc.trim().toUpperCase() }),
      });
      showToast({ message: 'Host payout settings saved!' });
      router.back();
    } catch {
      showToast({ message: 'Could not save payout account details.' });
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-host-payout-settings"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Payout Settings"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={2} />
        ) : (
          <>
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
                  Payout Method
                </Text>
                {query.data?.verifiedHostBadge ? (
                  <PillBadge label="Verified Host" tone="success" iconName="verified" />
                ) : (
                  <PillBadge label="KYC Recommended" tone="warning" iconName="shield" />
                )}
              </View>
              <View style={styles.chipRow}>
                <FilterChip label="UPI ID" selected={method === 'UPI'} onPress={() => setMethod('UPI')} />
                <FilterChip
                  label="Bank Account"
                  selected={method === 'BANK_ACCOUNT'}
                  onPress={() => setMethod('BANK_ACCOUNT')}
                />
              </View>

              <TextInputField
                label="Account holder legal name"
                placeholder="Aarav Mehta"
                value={accountHolderName}
                onChangeText={setAccountHolderName}
                testID="payout-holder-name"
              />

              {method === 'UPI' ? (
                <TextInputField
                  label="UPI ID"
                  placeholder="aarav@okicici"
                  value={upiId}
                  onChangeText={setUpiId}
                  autoCapitalize="none"
                  testID="payout-upi-input"
                />
              ) : (
                <>
                  <TextInputField
                    label="Bank account last 4 digits"
                    placeholder="4321"
                    value={bankLast4}
                    onChangeText={setBankLast4}
                    keyboardType="numeric"
                    maxLength={4}
                    testID="payout-bank-last4"
                  />
                  <TextInputField
                    label="IFSC code"
                    placeholder="HDFC0001234"
                    value={bankIfsc}
                    onChangeText={setBankIfsc}
                    autoCapitalize="characters"
                    maxLength={11}
                    testID="payout-bank-ifsc"
                  />
                </>
              )}

              <View
                style={[
                  styles.infoBox,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
                ]}
              >
                <AppIcon name="info" size={18} color={colors.onSurfaceVariant} />
                <Text style={[getTextStyle('body-sm', fontsLoaded), styles.flex1, { color: colors.onSurfaceVariant }]}>
                  Settlements are processed directly via NEFT/UPI within 48 hours after an experience finishes. Platform fee is flat 5%.
                </Text>
              </View>

              <Button
                label="Save Payout Account"
                iconName="check_circle"
                fullWidth
                loading={saveAccount.isPending}
                onPress={() => void handleSave()}
                testID="payout-save-submit"
              />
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
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Host KYC & Identity Trust
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Verify your PAN/Aadhaar once to unlock faster settlements and your Verified Host badge.
              </Text>
              <Button
                label="Open Verification Center"
                variant="secondary"
                iconName="verified_user"
                onPress={() => router.push('/verification' as Href)}
              />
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
  card: { padding: 16, borderWidth: 1, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 10 },
  flex1: { flex: 1 },
});
