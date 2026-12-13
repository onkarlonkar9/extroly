import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { clampDateToRange, dayStart } from '../utils/scheduleSelection';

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
  const minMs = mode === 'date' ? minimumDate?.getTime() : undefined;
  const maxMs = mode === 'date' ? maximumDate?.getTime() : undefined;
  const initialMs = initialDate.getTime();

  const safeInitial = useMemo(
    () =>
      clampDateToRange(
        new Date(initialMs),
        minMs !== undefined ? new Date(minMs) : undefined,
        maxMs !== undefined ? new Date(maxMs) : undefined,
      ),
    [initialMs, minMs, maxMs],
  );

  const [date, setDate] = useState(safeInitial);
  useEffect(() => {
    if (visible) setDate(safeInitial);
  }, [visible, safeInitial]);

  if (!visible) return null;

  const confirmLabel = mode === 'date' ? 'Use this date' : 'Use this time';
  const step = mode === 'date' ? 24 * 60 * 60 * 1000 : 30 * 60 * 1000;
  const adjust = (delta: number) => {
    const next = new Date(date.getTime() + delta * step);
    if (mode === 'date') {
      if (minMs !== undefined && dayStart(next) < dayStart(new Date(minMs))) return;
      if (maxMs !== undefined && dayStart(next) > dayStart(new Date(maxMs))) return;
    }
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
    <Modal transparent visible animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss picker"
          onPress={onCancel}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
        />
        <View
          accessibilityViewIsModal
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
            <View style={styles.actionItem}>
              <Button label="Cancel" variant="secondary" onPress={onCancel} fullWidth />
            </View>
            <View style={styles.actionItem}>
              <Button label={confirmLabel} onPress={() => onSelect(date)} fullWidth />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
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
  actionItem: { flex: 1 },
});
