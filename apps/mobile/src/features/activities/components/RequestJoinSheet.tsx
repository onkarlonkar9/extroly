import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { TextInputField } from '../../../shared/components/TextInputField';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface RequestJoinSheetProps {
  visible: boolean;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (introNote?: string) => void;
}

export function RequestJoinSheet({
  visible,
  loading = false,
  onClose,
  onSubmit,
}: RequestJoinSheetProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const [introNote, setIntroNote] = useState('');
  const [agreed, setAgreed] = useState(false);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Request to join"
      maxHeightRatio={0.78}
      testID="request-join-sheet"
    >
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        The host will review your request. Your spot is confirmed only after they approve it.
      </Text>
      <TextInputField
        label="Introduce yourself (optional)"
        value={introNote}
        onChangeText={setIntroNote}
        placeholder="What would you like the host to know?"
        multiline
        maxLength={140}
        showCharCount
        autoCapitalize="sentences"
        autoCorrect
        testID="request-join-intro"
      />
      <Pressable
        accessible
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        onPress={() => setAgreed((current) => !current)}
        style={styles.agreementRow}
        testID="request-join-agreement"
      >
        <Text
          style={[
            styles.checkbox,
            {
              borderColor: agreed ? colors.primary : colors.outlineVariant,
              backgroundColor: agreed ? colors.primary : colors.surfaceContainerLowest,
              borderRadius: radii.sm,
              color: colors.onPrimary,
            },
          ]}
        >
          {agreed ? '✓' : ''}
        </Text>
        <Text
          style={[
            getTextStyle('body-sm', fontsLoaded),
            styles.agreementText,
            { color: colors.onSurface },
          ]}
        >
          I’ll follow the activity guidelines and keep communication respectful.
        </Text>
      </Pressable>
      <Button
        label="Send request"
        loading={loading}
        disabled={!agreed}
        onPress={() => onSubmit(introNote.trim() || undefined)}
        fullWidth
        testID="request-join-submit"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  agreementRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  checkbox: { width: 22, height: 22, borderWidth: 1, textAlign: 'center', overflow: 'hidden' },
  agreementText: { flex: 1, flexShrink: 1 },
});
