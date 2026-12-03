import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { VerificationDocType, VerificationType } from '@extroly/contracts';
import {
  useMyVerificationQuery,
  useSubmitVerificationMutation,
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

const DOC_TYPES: Array<{ type: VerificationDocType; label: string }> = [
  { type: 'PAN', label: 'PAN Card' },
  { type: 'AADHAAR_MASKED', label: 'Masked Aadhaar' },
  { type: 'DRIVING_LICENSE', label: 'Driving License' },
  { type: 'PASSPORT', label: 'Passport' },
];

export default function IdentityVerificationScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const query = useMyVerificationQuery();
  const submitMutation = useSubmitVerificationMutation();

  const [verificationType, setVerificationType] = useState<VerificationType>('IDENTITY_KYC');
  const [documentType, setDocumentType] = useState<VerificationDocType>('PAN');
  const [last4, setLast4] = useState('');
  const [notes, setNotes] = useState('');

  const statusData = query.data;

  const submit = async () => {
    if (!/^[A-Za-z0-9]{4}$/.test(last4.trim())) {
      showToast({ message: 'Enter the last 4 alphanumeric characters of your ID.' });
      return;
    }
    try {
      await submitMutation.mutateAsync({
        verificationType,
        documentType,
        documentLast4: last4.trim().toUpperCase(),
        notes: notes.trim() || undefined,
      });
      setLast4('');
      setNotes('');
      showToast({ message: 'Verification submitted for Pune Ops review.' });
    } catch {
      showToast({ message: 'A verification request may already be pending.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-verification">
      <TopAppHeader
        variant="stickyBar"
        title="Identity & Host Trust"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {query.isLoading || !statusData ? (
          <SkeletonLoader variant="card" count={3} />
        ) : (
          <>
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.badgeRow}>
                <AppIcon
                  name={statusData.isVerifiedIdentity ? 'verified_user' : 'shield'}
                  size={24}
                  color={statusData.isVerifiedIdentity ? colors.primary : colors.onSurfaceVariant}
                />
                <View style={styles.copy}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    Trust Status
                  </Text>
                  <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                    {statusData.verifiedHostBadge
                      ? 'Verified Host & Identity Active'
                      : statusData.isVerifiedIdentity
                        ? 'Identity Verified'
                        : 'Submit KYC to unlock verified badges'}
                  </Text>
                </View>
                <PillBadge
                  label={statusData.isVerifiedIdentity ? 'Verified' : 'Standard'}
                  tone={statusData.isVerifiedIdentity ? 'success' : 'neutral'}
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
                Request Verification
              </Text>
              <View style={styles.chips}>
                <FilterChip
                  label="Identity KYC"
                  selected={verificationType === 'IDENTITY_KYC'}
                  onPress={() => setVerificationType('IDENTITY_KYC')}
                />
                <FilterChip
                  label="Host Verification"
                  selected={verificationType === 'HOST_VERIFICATION'}
                  onPress={() => setVerificationType('HOST_VERIFICATION')}
                />
              </View>
              <View style={styles.chips}>
                {DOC_TYPES.map((d) => (
                  <FilterChip
                    key={d.type}
                    label={d.label}
                    selected={documentType === d.type}
                    onPress={() => setDocumentType(d.type)}
                  />
                ))}
              </View>
              <TextInputField
                label="Last 4 characters of document"
                placeholder="1234"
                value={last4}
                onChangeText={setLast4}
                maxLength={4}
                autoCapitalize="characters"
                testID="verification-last4-input"
              />
              <TextInputField
                label="Context for reviewer (optional)"
                placeholder="Host links or organizer experience in Pune"
                value={notes}
                onChangeText={setNotes}
                multiline
                maxLength={500}
              />
              <Button
                label="Submit for Review"
                iconName="verified_user"
                fullWidth
                loading={submitMutation.isPending}
                onPress={() => void submit()}
                testID="verification-submit"
              />
            </View>

            {statusData.requests.length > 0 ? (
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
                  Verification History
                </Text>
                {statusData.requests.map((req) => (
                  <View key={req.id} style={styles.historyRow}>
                    <View style={styles.copy}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        {req.verificationType.replace('_', ' ')} · {req.documentType} ({req.documentLast4})
                      </Text>
                      {req.rejectionReason ? (
                        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
                          {req.rejectionReason}
                        </Text>
                      ) : null}
                    </View>
                    <PillBadge
                      label={req.status}
                      tone={req.status === 'APPROVED' ? 'success' : req.status === 'REJECTED' ? 'error' : 'warning'}
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  statusCard: { padding: 16, borderWidth: 1 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
