import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { getTextStyle, useTheme } from '../../../shared/theme';

export type ParticipantRemovalReason = 'DISRUPTIVE' | 'UNRESPONSIVE' | 'DUPLICATE' | 'OTHER';

const REASONS: Array<{ key: ParticipantRemovalReason; label: string }> = [
  { key: 'DISRUPTIVE', label: 'Disruptive behavior' },
  { key: 'UNRESPONSIVE', label: 'Unresponsive' },
  { key: 'DUPLICATE', label: 'Duplicate spot' },
  { key: 'OTHER', label: 'Other' },
];

export interface RemoveParticipantDialogProps {
  visible: boolean;
  participantName: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: ParticipantRemovalReason) => void;
}

export function RemoveParticipantDialog({
  visible,
  participantName,
  loading = false,
  onClose,
  onConfirm,
}: RemoveParticipantDialogProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const [reason, setReason] = useState<ParticipantRemovalReason | null>(null);

  useEffect(() => {
    if (!visible) setReason(null);
  }, [visible]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Remove participant"
      testID="remove-participant-dialog"
    >
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        Remove {participantName} from this plan? Their spot will be freed.
      </Text>
      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
        Choose a reason
      </Text>
      <View style={styles.reasonList}>
        {REASONS.map((option) => {
          const selected = reason === option.key;
          return (
            <Pressable
              key={option.key}
              accessible
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setReason(option.key)}
              style={[
                styles.reason,
                {
                  borderColor: selected ? colors.primary : colors.outlineVariant,
                  borderRadius: radii.lg,
                  backgroundColor: selected ? colors.primaryContainer : colors.surfaceContainerLow,
                },
              ]}
            >
              <View
                style={[
                  styles.radio,
                  {
                    borderColor: selected ? colors.primary : colors.outlineVariant,
                    backgroundColor: selected ? colors.primary : 'transparent',
                    borderRadius: radii.full,
                  },
                ]}
              />
              <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label="Remove from plan"
        variant="destructive"
        loading={loading}
        disabled={!reason}
        fullWidth
        onPress={() => reason && onConfirm(reason)}
        testID="remove-participant-confirm"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  reasonList: { gap: 8 },
  reason: {
    minHeight: 48,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
  },
  radio: { width: 18, height: 18, borderWidth: 2 },
});
