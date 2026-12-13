import React, { useEffect, useMemo, useRef, useState } from 'react';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { clampDateToRange } from '../utils/scheduleSelection';

export interface DateTimePickerControlProps {
  visible: boolean;
  mode: 'date' | 'time';
  initialDate: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onCancel: () => void;
  onSelect: (date: Date) => void;
}

/**
 * Native Date/Time picker control:
 * - Android: opens the native Material calendar/clock dialog once via DateTimePickerAndroid.open
 *   so there is never a duplicate bottom-sheet modal behind it.
 * - iOS: renders an inline spinner inside a themed bottom-sheet modal with equal-width Cancel and Confirm CTAs.
 */
export function DateTimePickerControl({
  visible,
  mode,
  initialDate,
  minimumDate,
  maximumDate,
  onCancel,
  onSelect,
}: DateTimePickerControlProps): React.JSX.Element | null {
  const { colors, fontsLoaded, mode: themeMode, radii } = useTheme();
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
  const resolvedRef = useRef(false);
  const callbacksRef = useRef({ onCancel, onSelect });
  callbacksRef.current = { onCancel, onSelect };

  const confirmLabel = mode === 'date' ? 'Use this date' : 'Use this time';

  useEffect(() => {
    if (visible) {
      setDate(safeInitial);
    }
  }, [visible, safeInitial]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible || !DateTimePickerAndroid) {
      return undefined;
    }

    resolvedRef.current = false;
    DateTimePickerAndroid.open({
      value: safeInitial,
      mode,
      display: 'default',
      minimumDate: minMs !== undefined ? new Date(minMs) : undefined,
      maximumDate: maxMs !== undefined ? new Date(maxMs) : undefined,
      is24Hour: false,
      positiveButton: { label: confirmLabel, textColor: colors.primaryContainer },
      negativeButton: { label: 'Cancel', textColor: colors.onSurfaceVariant },
      onChange: (event: DateTimePickerEvent, selected?: Date) => {
        if (resolvedRef.current) return;
        resolvedRef.current = true;
        if (event.type === 'set' && selected) {
          callbacksRef.current.onSelect(selected);
        } else {
          callbacksRef.current.onCancel();
        }
      },
    });

    return () => {
      void DateTimePickerAndroid.dismiss(mode).catch(() => undefined);
    };
  }, [
    visible,
    mode,
    safeInitial,
    minMs,
    maxMs,
    confirmLabel,
    colors.primaryContainer,
    colors.onSurfaceVariant,
  ]);

  if (!visible) return null;

  if (Platform.OS === 'android') {
    if (DateTimePickerAndroid) return null;
    return (
      <DateTimePicker
        mode={mode}
        value={safeInitial}
        display="default"
        minimumDate={minMs !== undefined ? new Date(minMs) : undefined}
        maximumDate={maxMs !== undefined ? new Date(maxMs) : undefined}
        onChange={(event, selected) => {
          if (event.type === 'set' && selected) {
            onSelect(selected);
          } else {
            onCancel();
          }
        }}
      />
    );
  }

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
          <DateTimePicker
            mode={mode}
            value={date}
            display="spinner"
            themeVariant={themeMode}
            textColor={colors.onSurface}
            minimumDate={minMs !== undefined ? new Date(minMs) : undefined}
            maximumDate={maxMs !== undefined ? new Date(maxMs) : undefined}
            onChange={(_event, selected) => {
              if (selected) setDate(selected);
            }}
            style={styles.picker}
          />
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
  sheet: { paddingTop: 24, paddingHorizontal: 18, paddingBottom: 28, gap: 14 },
  picker: { height: 210, width: '100%' },
  actions: { flexDirection: 'row', gap: 10 },
  actionItem: { flex: 1 },
});
