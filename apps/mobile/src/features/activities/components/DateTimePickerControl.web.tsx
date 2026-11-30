import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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

  const step = mode === 'date' ? 24 * 60 * 60 * 1000 : 30 * 60 * 1000;
  const adjust = (delta: number) => {
    const next = new Date(date.getTime() + delta * step);
    if (minimumDate && mode === 'date' && next < minimumDate) return;
    if (maximumDate && mode === 'date' && next > maximumDate) return;
    setDate(next);
  };
  const label =
    mode === 'date'
      ? date.toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

  return (
    <Modal transparent visible animationType="slide" onRequestClose={onCancel}>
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
          <View style={styles.adjuster}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Earlier"
              onPress={() => adjust(-1)}
              style={[styles.adjustButton, { backgroundColor: colors.surfaceContainerLow }]}
            >
              <Text
                style={[getTextStyle('title-md', fontsLoaded), { color: colors.primaryContainer }]}
              >
                −
              </Text>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {mode === 'date' ? '1 day' : '30 min'}
              </Text>
            </Pressable>
            <Text
              accessibilityLiveRegion="polite"
              style={[
                getTextStyle('title-md', fontsLoaded),
                styles.value,
                { color: colors.onSurface },
              ]}
            >
              {label}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Later"
              onPress={() => adjust(1)}
              style={[styles.adjustButton, { backgroundColor: colors.surfaceContainerLow }]}
            >
              <Text
                style={[getTextStyle('title-md', fontsLoaded), { color: colors.primaryContainer }]}
              >
                +
              </Text>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {mode === 'date' ? '1 day' : '30 min'}
              </Text>
            </Pressable>
          </View>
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
  sheet: { paddingTop: 24, paddingHorizontal: 18, paddingBottom: 28, gap: 20 },
  adjuster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  adjustButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 74,
    height: 68,
    borderRadius: 18,
  },
  value: { flex: 1, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
});
