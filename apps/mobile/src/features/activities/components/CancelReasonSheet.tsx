import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { HostCancellationReason } from '@extroly/contracts';
import { BottomSheet, Button, FilterChip, TextInputField } from '../../../shared/components';
import { AppIcon } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

const CANCELLATION_REASONS: ReadonlyArray<{ value: HostCancellationReason; label: string }> = [
  { value: 'WEATHER', label: 'Weather' },
  { value: 'EMERGENCY', label: 'Personal emergency' },
  { value: 'VENUE_UNAVAILABLE', label: 'Venue unavailable' },
  { value: 'LOW_TURNOUT', label: 'Low turnout' },
];

export function CancelReasonSheet({
  visible,
  startTime,
  joinedCount,
  offline = false,
  loading = false,
  error = null,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  startTime: string;
  joinedCount: number;
  offline?: boolean;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (reason: HostCancellationReason, note?: string) => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const [reason, setReason] = useState<HostCancellationReason | null>(null);
  const [note, setNote] = useState('');
  const startsWithinFourHours =
    new Date(startTime).getTime() > Date.now() &&
    new Date(startTime).getTime() - Date.now() < 4 * 60 * 60 * 1000;
  const showsReliabilityNotice = startsWithinFourHours && joinedCount >= 2;

  useEffect(() => {
    if (visible) {
      setReason(null);
      setNote('');
    }
  }, [visible]);

  return (
    <BottomSheet
      visible={visible}
      onClose={loading ? () => undefined : onClose}
      title="Confirm cancellation"
      maxHeightRatio={0.9}
      testID="cancel-reason-sheet"
    >
      <View
        style={[
          styles.warningHeader,
          { backgroundColor: colors.errorContainer, borderRadius: radii.lg },
        ]}
      >
        <AppIcon name="warning" size={22} color={colors.onErrorContainer} />
        <View style={styles.warningCopy}>
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onErrorContainer }]}>
            This will cancel your plan
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}>
            {Math.max(0, joinedCount - 1)} confirmed{' '}
            {joinedCount - 1 === 1 ? 'person has' : 'people have'} joined. They’ll be notified and
            the activity chat will become read-only.
          </Text>
        </View>
      </View>

      {showsReliabilityNotice ? (
        <View
          style={[
            styles.lateNotice,
            { backgroundColor: colors.warningContainer, borderRadius: radii.md },
          ]}
        >
          <Text
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
          >
            This starts in less than 4 hours. A late cancellation with attendees may affect your
            hosting access.
          </Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          Why are you cancelling? Choose one reason.
        </Text>
        <View style={styles.reasons}>
          {CANCELLATION_REASONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={reason === option.value}
              disabled={loading}
              onPress={() => setReason(option.value)}
              testID={`cancel-reason-${option.value.toLowerCase()}`}
            />
          ))}
        </View>
      </View>

      <TextInputField
        label="Note for attendees (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Add a short explanation"
        multiline
        maxLength={240}
        showCharCount
        editable={!loading}
        testID="cancel-attendee-note"
      />

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
        >
          {error}
        </Text>
      ) : null}
      {offline ? (
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}>
          Reconnect to cancel this plan. Your edits are not sent while offline.
        </Text>
      ) : null}

      <Button
        label="Confirm cancellation"
        variant="destructive"
        fullWidth
        loading={loading}
        disabled={!reason || offline || loading}
        onPress={() => {
          if (!reason) return;
          onConfirm(reason, note.trim() || undefined);
        }}
        testID="confirm-activity-cancellation"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  warningHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 },
  warningCopy: { flex: 1, gap: 4 },
  lateNotice: { padding: 12 },
  section: { gap: 10 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
