import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { REPORT_REASONS, type ReportReason, type ReportTargetType } from '@extroly/contracts';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { Button } from '../../src/shared/components/Button';
import { IconButton } from '../../src/shared/components/IconButton';
import { TextInputField } from '../../src/shared/components/TextInputField';
import {
  SafetyCard,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { useCreateSafetyReportMutation } from '../../src/features/safety/hooks/useSafetyMutations';
import { ApiClientError } from '../../src/shared/api/types';
import { pickAndUploadImage, type UploadedImageResult } from '../../src/shared/utils/mediaUpload';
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
    incident?: string | string[];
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
  const isUrgentIncident = first(params.incident) === 'true' || suggestedReason === 'OFFLINE_INCIDENT';
  const report = useCreateSafetyReportMutation();
  const [step, setStep] = useState<1 | 2 | 3>(isUrgentIncident ? 2 : 1);
  const [reason, setReason] = useState<ReportReason | null>(
    REPORT_REASONS.includes(suggestedReason as ReportReason)
      ? (suggestedReason as ReportReason)
      : isUrgentIncident
        ? 'OFFLINE_INCIDENT'
        : null,
  );
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [confirmedSafe, setConfirmedSafe] = useState(!isUrgentIncident);
  const [attachments, setAttachments] = useState<UploadedImageResult[]>([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [error, setError] = useState('');
  const serverAlreadyReported =
    report.isError &&
    report.error instanceof ApiClientError &&
    report.error.code === 'ALREADY_REPORTED';
  const contextReady = Boolean(targetType && targetId);
  const reasonOptions = useMemo(() => [...REPORT_REASONS], []);

  const attachEvidence = async () => {
    if (attachments.length >= 3 || uploadingEvidence) return;
    setError('');
    setUploadingEvidence(true);
    try {
      const uploaded = await pickAndUploadImage({
        purpose: 'REPORT_EVIDENCE',
        maxDimension: 1280,
      });
      if (uploaded) {
        setAttachments((prev) => [...prev, uploaded].slice(0, 3));
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not upload evidence photo right now.',
      );
    } finally {
      setUploadingEvidence(false);
    }
  };

  const submit = async () => {
    if (!reason || !targetType || !targetId) return;
    if (isUrgentIncident && !confirmedSafe) {
      setError('Please confirm whether you are in a safe public place or contact emergency services first.');
      return;
    }
    setError('');
    try {
      await report.mutateAsync({
        targetType,
        targetId,
        reason,
        ...(details.trim() ? { details: details.trim() } : {}),
        alsoBlockUser: alsoBlock && Boolean(reportedUserId),
        ...(attachments.length > 0
          ? { attachmentAssetIds: attachments.map((item) => item.assetId) }
          : {}),
        ...(isUrgentIncident ? { priorityOverride: 'P0' as const } : {}),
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
    <SafetyScreenFrame
      title={step === 3 ? 'Report submitted' : isUrgentIncident ? 'Urgent incident report' : 'Report'}
    >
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
          <Button
            label="Message Safety Support"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/settings/support' as Href)}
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
              {isUrgentIncident ? (
                <View
                  style={[
                    styles.incidentBanner,
                    { backgroundColor: colors.errorContainer, borderRadius: radii.md },
                  ]}
                >
                  <View style={styles.incidentHeaderRow}>
                    <AppIcon name="emergency" size={20} color={colors.onErrorContainer} />
                    <Text
                      style={[
                        getTextStyle('title-sm', fontsLoaded),
                        { color: colors.onErrorContainer, flex: 1 },
                      ]}
                    >
                      Priority P0 · Immediate Safety Review
                    </Text>
                  </View>
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onErrorContainer },
                    ]}
                  >
                    Our Pune Trust & Safety team reviews urgent offline incidents immediately. Call
                    112 or 100 first if anyone is at risk.
                  </Text>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: confirmedSafe }}
                    onPress={() => setConfirmedSafe((prev) => !prev)}
                    style={styles.safeCheckRow}
                    testID="incident-safe-now-checkbox"
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: colors.onErrorContainer,
                          backgroundColor: confirmedSafe ? colors.onErrorContainer : 'transparent',
                        },
                      ]}
                    >
                      {confirmedSafe ? (
                        <Text
                          style={[getTextStyle('label-sm', fontsLoaded), { color: colors.errorContainer }]}
                        >
                          ✓
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        getTextStyle('label-md', fontsLoaded),
                        { color: colors.onErrorContainer, flex: 1 },
                      ]}
                    >
                      I am safe now and ready to share incident details
                    </Text>
                  </Pressable>
                </View>
              ) : null}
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

              <View style={styles.evidenceSection}>
                <View style={styles.evidenceHeader}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    Evidence screenshots ({attachments.length}/3)
                  </Text>
                  <Button
                    label="Add photo"
                    variant="secondary"
                    compact
                    iconName="add_a_photo"
                    disabled={attachments.length >= 3 || uploadingEvidence || report.isPending}
                    loading={uploadingEvidence}
                    onPress={() => void attachEvidence()}
                    testID="report-add-evidence"
                  />
                </View>
                {attachments.length > 0 ? (
                  <View style={styles.evidenceStrip}>
                    {attachments.map((item) => (
                      <View key={item.assetId} style={styles.evidenceItem}>
                        <Image
                          source={{ uri: item.localUri || item.publicUrl }}
                          style={[styles.evidenceThumb, { borderRadius: radii.md }]}
                          contentFit="cover"
                        />
                        <View style={styles.evidenceRemove}>
                          <IconButton
                            iconName="close"
                            size="compact"
                            surface="neutral"
                            accessibilityLabel="Remove screenshot"
                            onPress={() =>
                              setAttachments((prev) =>
                                prev.filter((candidate) => candidate.assetId !== item.assetId),
                              )
                            }
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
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
  incidentBanner: { padding: 14, gap: 8 },
  incidentHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  safeCheckRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  evidenceSection: { gap: 8 },
  evidenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  evidenceStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  evidenceItem: { position: 'relative' },
  evidenceThumb: { width: 76, height: 76 },
  evidenceRemove: { position: 'absolute', top: -6, right: -6 },
});
