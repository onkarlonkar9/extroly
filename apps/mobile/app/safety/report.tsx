import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { REPORT_REASONS, type ReportReason, type ReportTargetType } from '@extroly/contracts';
import { Button } from '../../src/shared/components/Button';
import { TextInputField } from '../../src/shared/components/TextInputField';
import {
  SafetyCard,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { useCreateSafetyReportMutation } from '../../src/features/safety/hooks/useSafetyMutations';
import { ApiClientError } from '../../src/shared/api/types';
import { getTextStyle, useTheme } from '../../src/shared/theme';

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

const TARGET_TYPES: readonly ReportTargetType[] = ['USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReportScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{
    targetType?: string | string[];
    targetId?: string | string[];
    targetLabel?: string | string[];
    reportedUserId?: string | string[];
    reason?: string | string[];
  }>();
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const targetTypeValue = first(params.targetType);
  const targetType = TARGET_TYPES.includes(targetTypeValue as ReportTargetType)
    ? (targetTypeValue as ReportTargetType)
    : undefined;
  const targetId = first(params.targetId);
  const targetLabel = first(params.targetLabel) || 'selected content';
  const reportedUserId = first(params.reportedUserId);
  const suggestedReason = first(params.reason);
  const report = useCreateSafetyReportMutation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [reason, setReason] = useState<ReportReason | null>(
    REPORT_REASONS.includes(suggestedReason as ReportReason)
      ? (suggestedReason as ReportReason)
      : null,
  );
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [error, setError] = useState('');
  const serverAlreadyReported =
    report.isError &&
    report.error instanceof ApiClientError &&
    report.error.code === 'ALREADY_REPORTED';
  const contextReady = Boolean(targetType && targetId);
  const reasonOptions = useMemo(() => [...REPORT_REASONS], []);

  const submit = async () => {
    if (!reason || !targetType || !targetId) return;
    setError('');
    try {
      await report.mutateAsync({
        targetType,
        targetId,
        reason,
        ...(details.trim() ? { details: details.trim() } : {}),
        alsoBlockUser: alsoBlock && Boolean(reportedUserId),
        ...(reportedUserId ? { reportedUserId } : {}),
      });
      setStep(3);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.code === 'ALREADY_REPORTED') {
        setStep(3);
      } else if (caught instanceof ApiClientError && caught.isNetworkError) {
        setError('Internet needed to submit report — Retry. Your description is saved here.');
      } else {
        setError(
          'We couldn’t submit this report. Please try again. Your description is still here.',
        );
      }
    }
  };

  return (
    <SafetyScreenFrame title={step === 3 ? 'Report submitted' : 'Report'}>
      {step === 3 ? (
        <SafetyCard>
          <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
            {serverAlreadyReported
              ? 'This item was already reported'
              : 'Thank you for letting us know'}
          </Text>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {serverAlreadyReported
              ? 'Your existing report remains in the Moderation status list.'
              : 'Our team will review your report. You can check its status at any time.'}
          </Text>
          <Button
            label="Track in Moderation Status"
            variant="secondary"
            fullWidth
            onPress={() => router.replace('/safety/moderation-status' as Href)}
          />
          <Button label="Done" fullWidth onPress={() => router.back()} />
        </SafetyCard>
      ) : !contextReady ? (
        <SafetyCard>
          <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
            Choose what to report
          </Text>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Open the member profile, plan, community, or message and choose Report. This attaches
            the right context so our team can review it.
          </Text>
          {reason === 'OFFLINE_INCIDENT' ? (
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                {
                  color: colors.onErrorContainer,
                  backgroundColor: colors.errorContainer,
                  padding: 12,
                  borderRadius: radii.md,
                },
              ]}
            >
              If anyone is in immediate danger, call emergency services now. You can still submit an
              offline incident report from the related member or plan.
            </Text>
          ) : null}
          <Button
            label="Emergency Helplines"
            variant="destructiveOutline"
            fullWidth
            onPress={() => router.push('/safety/emergency' as Href)}
          />
        </SafetyCard>
      ) : (
        <>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Reporting {targetLabel}. Your report is private and helps keep the community safe.
          </Text>
          <Text
            accessibilityRole="text"
            style={[getTextStyle('label-md', fontsLoaded), { color: colors.secondary }]}
          >
            Step {step} of 2
          </Text>
          {step === 1 ? (
            <SafetyCard>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                What happened?
              </Text>
              {reasonOptions.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: reason === option }}
                  onPress={() => setReason(option)}
                  style={styles.option}
                >
                  <View
                    style={[
                      styles.radio,
                      { borderColor: reason === option ? colors.primary : colors.outline },
                    ]}
                  >
                    {reason === option ? (
                      <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      getTextStyle('body-md', fontsLoaded),
                      styles.optionLabel,
                      { color: colors.onSurface },
                    ]}
                  >
                    {REASON_LABELS[option]}
                  </Text>
                </Pressable>
              ))}
              {reason === 'OFFLINE_INCIDENT' ? (
                <Button
                  label="Emergency Helplines"
                  variant="destructiveOutline"
                  fullWidth
                  onPress={() => router.push('/safety/emergency' as Href)}
                />
              ) : null}
              <Button label="Next" fullWidth disabled={!reason} onPress={() => setStep(2)} />
            </SafetyCard>
          ) : (
            <SafetyCard>
              <TextInputField
                label="Add details (optional)"
                value={details}
                onChangeText={setDetails}
                placeholder="Share what would help our team review this"
                multiline
                maxLength={500}
                showCharCount
                autoCapitalize="sentences"
                helperText="Avoid including private contact information."
              />
              {reportedUserId ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: alsoBlock }}
                  onPress={() => setAlsoBlock((value) => !value)}
                  style={styles.blockRow}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: alsoBlock ? colors.primary : colors.outline,
                        backgroundColor: alsoBlock ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    {alsoBlock ? (
                      <Text
                        style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onPrimary }]}
                      >
                        ✓
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      getTextStyle('body-md', fontsLoaded),
                      styles.optionLabel,
                      { color: colors.onSurface },
                    ]}
                  >
                    Also block this user
                  </Text>
                </Pressable>
              ) : null}
              {error ? (
                <Text
                  accessibilityRole="alert"
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
                >
                  {error}
                </Text>
              ) : null}
              <Button
                label="Submit report"
                fullWidth
                loading={report.isPending}
                onPress={() => void submit()}
              />
              <Button label="Back" variant="tertiary" fullWidth onPress={() => setStep(1)} />
            </SafetyCard>
          )}
        </>
      )}
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionLabel: { flex: 1 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  blockRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
