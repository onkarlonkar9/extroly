import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, IconButton } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function withPart(date: Date, part: 'day' | 'month' | 'year', value: number): Date {
  const next = new Date(date);
  if (part === 'day') next.setDate(value);
  if (part === 'month') {
    next.setDate(1);
    next.setMonth(value);
    next.setDate(Math.min(date.getDate(), getDaysInMonth(next.getFullYear(), next.getMonth())));
  }
  if (part === 'year') {
    const day = date.getDate();
    next.setDate(1);
    next.setFullYear(value);
    next.setDate(Math.min(day, getDaysInMonth(next.getFullYear(), next.getMonth())));
  }
  return next;
}

export function DatePickerSheet({
  visible,
  initialDate,
  onCancel,
  onSelect,
}: {
  visible: boolean;
  initialDate: Date;
  onCancel: () => void;
  onSelect: (date: Date) => void;
}): React.JSX.Element | null {
  const [date, setDate] = useState(initialDate);
  const [activePart, setActivePart] = useState<'day' | 'month' | 'year'>('day');
  const { colors, fontsLoaded, radii } = useTheme();
  const currentYear = new Date().getFullYear();
  const options = useMemo(() => {
    if (activePart === 'day')
      return Array.from(
        { length: getDaysInMonth(date.getFullYear(), date.getMonth()) },
        (_, i) => i + 1,
      );
    if (activePart === 'month') return MONTHS.map((_, i) => i);
    return Array.from({ length: currentYear - 1900 + 1 }, (_, i) => currentYear - i);
  }, [activePart, currentYear, date]);
  const currentValue =
    activePart === 'day'
      ? date.getDate()
      : activePart === 'month'
        ? date.getMonth()
        : date.getFullYear();
  const selectedIndex = options.indexOf(currentValue);
  const initialTimestamp = initialDate.getTime();

  useEffect(() => {
    if (visible) setDate(new Date(initialTimestamp));
  }, [visible, initialTimestamp]);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close date picker"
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
          <View style={styles.heading}>
            <Text
              accessibilityRole="header"
              style={[
                getTextStyle('headline-md', fontsLoaded),
                { color: colors.onSurface, flex: 1 },
              ]}
            >
              Date of birth
            </Text>
            <IconButton
              iconName="close"
              accessibilityLabel="Close"
              surface="neutral"
              onPress={onCancel}
            />
          </View>
          <View style={styles.parts}>
            {(['day', 'month', 'year'] as const).map((part) => {
              const value =
                part === 'day'
                  ? date.getDate()
                  : part === 'month'
                    ? MONTHS[date.getMonth()]
                    : date.getFullYear();
              return (
                <Pressable
                  key={part}
                  accessibilityRole="button"
                  accessibilityLabel={`${part}: ${value}`}
                  accessibilityState={{ selected: activePart === part }}
                  onPress={() => setActivePart(part)}
                  style={[
                    styles.part,
                    {
                      borderRadius: radii.lg,
                      backgroundColor:
                        activePart === part
                          ? colors.secondaryContainer
                          : colors.surfaceContainerLow,
                    },
                  ]}
                >
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {part.toUpperCase()}
                  </Text>
                  <Text
                    style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
                  >
                    {value}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <ScrollView
            key={activePart}
            style={[
              styles.optionList,
              { borderRadius: radii.lg, backgroundColor: colors.surfaceContainerLow },
            ]}
            contentOffset={{ x: 0, y: Math.max(0, selectedIndex * 48 - 96) }}
            keyboardShouldPersistTaps="handled"
          >
            {options.map((option) => {
              const selected = option === currentValue;
              const text = activePart === 'month' ? MONTHS[option] : String(option);
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDate((current) => withPart(current, activePart, option))}
                  style={[
                    styles.option,
                    { backgroundColor: selected ? colors.secondaryContainer : 'transparent' },
                  ]}
                >
                  <Text
                    style={[
                      getTextStyle('body-md', fontsLoaded),
                      { color: selected ? colors.onSecondaryContainer : colors.onSurface },
                    ]}
                  >
                    {text}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Button label="Use this date" fullWidth onPress={() => onSelect(date)} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '86%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  parts: { flexDirection: 'row', gap: 8 },
  part: { minHeight: 62, flex: 1, justifyContent: 'center', alignItems: 'center', gap: 4 },
  optionList: { height: 240 },
  option: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
