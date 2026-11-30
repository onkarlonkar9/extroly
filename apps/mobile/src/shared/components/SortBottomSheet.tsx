import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ExploreSort } from '../models/explore';
import { getTextStyle, useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';

const SORT_OPTIONS: readonly { value: ExploreSort; label: string; description: string }[] = [
  { value: 'recommended', label: 'Recommended', description: 'Plans picked for you' },
  { value: 'soonest', label: 'Soonest', description: 'Starting first' },
  { value: 'nearest', label: 'Nearest', description: 'Closest to your neighborhood' },
  { value: 'filling_fast', label: 'Spots Filling Fast', description: 'Nearly full plans first' },
];

export interface SortBottomSheetProps {
  visible: boolean;
  selectedSort: ExploreSort;
  onSelect: (sort: ExploreSort) => void;
  onClose: () => void;
}

export function SortBottomSheet({
  visible,
  selectedSort,
  onSelect,
  onClose,
}: SortBottomSheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Sort plans" testID="explore-sort-sheet">
      <View accessibilityRole="radiogroup" style={styles.options}>
        {SORT_OPTIONS.map((option) => {
          const selected = selectedSort === option.value;
          return (
            <Pressable
              key={option.value}
              accessible
              accessibilityRole="radio"
              accessibilityLabel={`${option.label}. ${option.description}`}
              accessibilityState={{ checked: selected }}
              onPress={() => {
                onSelect(option.value);
                onClose();
              }}
              style={({ pressed }) => [
                styles.option,
                {
                  borderRadius: radii.lg,
                  borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                  backgroundColor: selected
                    ? colors.surfaceContainerLow
                    : colors.surfaceContainerLowest,
                },
                pressed && styles.pressed,
              ]}
              testID={`explore-sort-${option.value}`}
            >
              <View style={styles.optionCopy}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {option.label}
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {option.description}
                </Text>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  {
                    borderRadius: radii.full,
                    borderColor: selected ? colors.primaryContainer : colors.outline,
                  },
                ]}
              >
                {selected ? (
                  <View style={[styles.radioInner, { backgroundColor: colors.primaryContainer }]} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: 8,
  },
  option: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  pressed: {
    opacity: 0.82,
  },
});
