import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { REPORT_REASONS, type ReportReason } from '@extroly/contracts';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { TextInputField } from '../../../shared/components/TextInputField';
import { getTextStyle, useTheme } from '../../../shared/theme';

const REASON_LABELS: Record<ReportReason, string> = {
  HARASSMENT_FLIRTING: 'Harassment or unwanted flirting',
  PRIVATE_RESIDENCE: 'Unsafe or misleading location',
  FAKE_SCAM: 'Fake profile or scam',
  COMMERCIAL_SPAM: 'Commercial spam',
  INAPPROPRIATE_MESSAGE: 'Inappropriate message',
  NO_SHOW_MISLEADING: 'No-show or misleading plan',
  SUSPECTED_UNDERAGE: 'I think this person may be under 18',
  OFFLINE_INCIDENT: 'Offline incident',
  OTHER: 'Something else',
};

const REASON_DESCRIPTIONS: Partial<Record<ReportReason, string>> = {
  HARASSMENT_FLIRTING: 'Unwanted advances, persistent messaging, or inappropriate comments',
  FAKE_SCAM: 'Fake identity, stolen photos, or suspicious requests',
  SUSPECTED_UNDERAGE: 'If you believe this person is under 18, let us know',
  OFFLINE_INCIDENT: 'Something happened during an in-person meeting',
};

export interface ReportReasonBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  targetLabel?: string;
  onSubmit: (reason: ReportReason, details?: string) => void | Promise<void>;
  loading?: boolean;
  testID?: string;
}

/**
 * Bottom sheet for selecting a report reason and optionally adding details.
 * Used across Activity Detail, Profile, and Chat screens for consistent reporting UX.
 */
export function ReportReasonBottomSheet({
  visible,
  onClose,
  targetLabel = 'this',
  onSubmit,
  loading = false,
  testID = 'report-reason-sheet',
}: ReportReasonBottomSheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedReason, setSelectedReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');

  const handleClose = () => {
    if (!loading) {
      setStep(1);
      setSelectedReason(null);
      setDetails('');
      onClose();
    }
  };

  const handleNext = () => {
    if (selectedReason) {
      setStep(2);
    }
  };

  const handleSubmit = async () => {
    if (selectedReason) {
      await onSubmit(selectedReason, details.trim() || undefined);
      handleClose();
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title={step === 1 ? 'Report' : 'Add details'}
      maxHeightRatio={0.8}
      testID={testID}
    >
      <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.description,
            { color: colors.onSurfaceVariant },
          ]}
        >
          {step === 1
            ? `Reporting ${targetLabel}. Your report is private and helps keep the community safe.`
            : 'Share what would help our team review this. Avoid including private contact information.'}
        </Text>

        {step === 1 ? (
          <>
            <Text
              style={[
                getTextStyle('title-md', fontsLoaded),
                styles.sectionTitle,
                { color: colors.onSurface },
              ]}
            >
              What happened?
            </Text>

            {REPORT_REASONS.map((reason) => (
              <Pressable
                key={reason}
                accessibilityRole="radio"
                accessibilityState={{ checked: selectedReason === reason }}
                onPress={() => setSelectedReason(reason)}
                disabled={loading}
                style={[
                  styles.reasonOption,
                  {
                    borderColor:
                      selectedReason === reason ? colors.primary : colors.outlineVariant,
                    backgroundColor:
                      selectedReason === reason ? colors.primaryContainer : colors.surface,
                    borderRadius: radii.md,
                  },
                ]}
                testID={`${testID}-reason-${reason}`}
              >
                <View style={styles.reasonContent}>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: selectedReason === reason ? colors.primary : colors.outline },
                    ]}
                  >
                    {selectedReason === reason ? (
                      <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />
                    ) : null}
                  </View>

                  <View style={styles.reasonText}>
                    <Text
                      style={[
                        getTextStyle('body-md', fontsLoaded),
                        { color: colors.onSurface, fontWeight: '500' },
                      ]}
                    >
                      {REASON_LABELS[reason]}
                    </Text>
                    {REASON_DESCRIPTIONS[reason] ? (
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {REASON_DESCRIPTIONS[reason]}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {reason === 'OFFLINE_INCIDENT' && selectedReason === reason ? (
                  <View
                    style={[
                      styles.emergencyBanner,
                      {
                        backgroundColor: colors.errorContainer,
                        borderRadius: radii.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onErrorContainer },
                      ]}
                    >
                      If anyone is in immediate danger, call emergency services now.
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ))}

            <View style={styles.actions}>
              <Button
                label="Next"
                variant="primary"
                fullWidth
                disabled={!selectedReason || loading}
                onPress={handleNext}
                testID={`${testID}-next`}
              />
            </View>
          </>
        ) : (
          <>
            <View
              style={[
                styles.selectedReasonCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderRadius: radii.md,
                },
              ]}
            >
              <Text
                style={[
                  getTextStyle('label-md', fontsLoaded),
                  { color: colors.onSurfaceVariant },
                ]}
              >
                Selected reason
              </Text>
              <Text
                style={[
                  getTextStyle('body-md', fontsLoaded),
                  { color: colors.onSurface, fontWeight: '500' },
                ]}
              >
                {selectedReason ? REASON_LABELS[selectedReason] : ''}
              </Text>
            </View>

            <TextInputField
              label="Details (optional)"
              value={details}
              onChangeText={setDetails}
              placeholder="What would help our team review this?"
              multiline
              maxLength={500}
              showCharCount
              autoCapitalize="sentences"
              editable={!loading}
            />

            <View style={styles.actions}>
              <Button
                label="Submit report"
                variant="primary"
                fullWidth
                loading={loading}
                onPress={() => void handleSubmit()}
                testID={`${testID}-submit`}
              />
              <Button
                label="Back"
                variant="tertiary"
                fullWidth
                disabled={loading}
                onPress={() => setStep(1)}
                testID={`${testID}-back`}
              />
            </View>
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flex: 1,
  },
  description: {
    marginBottom: 16,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  reasonOption: {
    marginBottom: 12,
    borderWidth: 2,
    padding: 12,
  },
  reasonContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  reasonText: {
    flex: 1,
    gap: 4,
  },
  emergencyBanner: {
    marginTop: 8,
    padding: 10,
  },
  selectedReasonCard: {
    padding: 12,
    gap: 4,
    marginBottom: 16,
  },
  actions: {
    marginTop: 8,
    gap: 10,
  },
});
