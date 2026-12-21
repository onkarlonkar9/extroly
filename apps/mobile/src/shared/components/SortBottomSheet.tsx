import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ExploreSort } from '../models/explore';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';
import { BottomSheet } from './BottomSheet';

const SORT_OPTIONS: readonly {
  value: ExploreSort;
  label: string;
  description: string;
  iconName: AppIconName;
}[] = [
  {
    value: 'recommended',
    label: 'Most relevant',
    description: 'Plans picked around your interests',
    iconName: 'auto_awesome',
  },
  {
    value: 'nearest',
    label: 'Nearest to me',
    description: 'Closest to your neighborhood',
    iconName: 'near_me',
  },
  {
    value: 'soonest',
    label: 'Soonest date',
    description: 'Starting soon in Pune',
    iconName: 'event',
  },
  {
    value: 'newest',
    label: 'Newest added',
    description: 'Freshly published neighborhood plans',
    iconName: 'fiber_new',
  },
  {
    value: 'popular',
    label: 'Most popular',
    description: 'High-interest & active meetups',
    iconName: 'trending_up',
  },
  {
    value: 'filling_fast',
    label: 'Spots filling fast',
    description: 'Nearly full plans first',
    iconName: 'local_fire_department',
  },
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        accessibilityRole="radiogroup"
        contentContainerStyle={styles.options}
      >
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
              <AppIcon
                name={option.iconName}
                size={20}
                color={selected ? colors.primary : colors.onSurfaceVariant}
              />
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
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: 8,
  },
  option: {
    minHeight: 58,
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
