import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { TextInputField } from '../../../shared/components/TextInputField';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface ConnectNoteModalProps {
  visible: boolean;
  recipientName: string;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (introNote?: string) => void;
}

export function ConnectNoteModal({
  visible,
  recipientName,
  loading = false,
  onClose,
  onSubmit,
}: ConnectNoteModalProps): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();
  const [note, setNote] = useState('');

  useEffect(() => {
    if (visible) setNote('');
  }, [visible]);

  return (
    <BottomSheet
      visible={visible}
      onClose={loading ? () => undefined : onClose}
      title={`Connect with ${recipientName}`}
      testID="connect-note-modal"
    >
      <View style={styles.content}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Add a short note about where you met. This is optional.
        </Text>
        <TextInputField
          label="A note for them"
          value={note}
          onChangeText={setNote}
          placeholder="It was nice meeting you at the plan."
          multiline
          maxLength={140}
          showCharCount
          editable={!loading}
          testID="connect-intro-note"
        />
        <Button
          label="Send request"
          fullWidth
          loading={loading}
          onPress={() => onSubmit(note.trim() || undefined)}
          testID="connect-send-request"
        />
        <Button
          label="Send without a note"
          variant="secondary"
          fullWidth
          disabled={loading}
          onPress={() => onSubmit(undefined)}
          testID="connect-skip-note"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
    paddingBottom: 12,
  },
});
