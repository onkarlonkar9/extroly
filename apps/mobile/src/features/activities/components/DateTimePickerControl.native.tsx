import React, { useEffect, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function DateTimePickerControl({
  visible,
  mode,
  initialDate,
  minimumDate,
  maximumDate,
  onCancel,
  onSelect,
}: {
  visible: boolean;
  mode: 'date' | 'time';
  initialDate: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onCancel: () => void;
  onSelect: (date: Date) => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const [date, setDate] = useState(initialDate);
  useEffect(() => {
    if (visible) setDate(initialDate);
  }, [visible, initialDate]);
  if (!visible) return null;

  return (
    <Modal transparent visible animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
            },
          ]}
        >
          <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
            {mode === 'date' ? 'Choose a date' : 'Choose a time'}
          </Text>
          <DateTimePicker
            mode={mode}
            value={date}
            display="spinner"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(_event, selected) => {
              if (selected) setDate(selected);
            }}
            style={styles.picker}
          />
          <View style={styles.actions}>
            <Button label="Cancel" variant="secondary" onPress={onCancel} fullWidth />
            <Button label="Use this time" onPress={() => onSelect(date)} fullWidth />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(14, 18, 24, 0.35)' },
  sheet: { paddingTop: 24, paddingHorizontal: 18, paddingBottom: 28, gap: 14 },
  picker: { height: 210, width: '100%' },
  actions: { flexDirection: 'row', gap: 10 },
});
