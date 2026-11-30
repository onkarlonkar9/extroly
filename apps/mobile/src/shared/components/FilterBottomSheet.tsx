import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ActivityVibeTag } from '@extroly/contracts';
import {
  DEFAULT_EXPLORE_FILTERS,
  type ExploreDateWindow,
  type ExploreFilterValues,
  type ExploreRadiusKm,
} from '../models/explore';
import { getTextStyle, useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { FilterChip } from './FilterChip';
import { TextInputField } from './TextInputField';

const CATEGORY_OPTIONS = [
  { slug: undefined, label: 'All categories' },
  { slug: 'wellness', label: 'Wellness' },
  { slug: 'cafes', label: 'Cafes & Food' },
  { slug: 'sports', label: 'Sports & Turfs' },
  { slug: 'outdoors', label: 'Outdoors & Treks' },
  { slug: 'board-games', label: 'Board Games' },
  { slug: 'creative', label: 'Art & Creative' },
  { slug: 'books-film', label: 'Books & Cinema' },
  { slug: 'tech-social', label: 'Tech & Startups' },
] as const;

const DATE_OPTIONS: readonly { value: ExploreDateWindow; label: string }[] = [
  { value: 'any', label: 'Anytime' },
  { value: 'today', label: 'Today' },
  { value: 'tonight', label: 'Tonight' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'weekend', label: 'This weekend' },
  { value: 'custom', label: 'Custom dates' },
];

const DISTANCE_OPTIONS: readonly { value: ExploreRadiusKm; label: string }[] = [
  { value: '2', label: '2 km' },
  { value: '5', label: '5 km' },
  { value: '10', label: '10 km' },
  { value: '15', label: '15 km' },
  { value: '20', label: '20 km' },
  { value: 'city', label: 'All Pune' },
];

const VIBE_OPTIONS: readonly { value: ActivityVibeTag; label: string }[] = [
  { value: 'beginner_friendly', label: 'Beginner friendly' },
  { value: 'alcohol_free', label: 'Alcohol-free' },
  { value: 'pet_friendly', label: 'Pet friendly' },
  { value: 'women_only', label: 'Women-only' },
];

const COST_OPTIONS = [
  { value: 'all', label: 'All costs' },
  { value: 'free', label: 'Free' },
  { value: 'shared', label: 'Shared / venue cost' },
] as const;

export interface FilterBottomSheetProps {
  visible: boolean;
  filters: ExploreFilterValues;
  onClose: () => void;
  onApply: (filters: ExploreFilterValues) => void;
}

function copyFilters(filters: ExploreFilterValues): ExploreFilterValues {
  return { ...filters, vibe: [...filters.vibe] };
}

function isDateValueValid(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function FilterBottomSheet({
  visible,
  filters,
  onClose,
  onApply,
}: FilterBottomSheetProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const [staged, setStaged] = useState(() => copyFilters(filters));

  useEffect(() => {
    if (visible) setStaged(copyFilters(filters));
  }, [
    visible,
    filters.categorySlug,
    filters.dateWindow,
    filters.fromDate,
    filters.toDate,
    filters.radiusKm,
    filters.costType,
    filters.matchInterests,
    filters.vibe,
  ]);

  const fromDateValid = isDateValueValid(staged.fromDate);
  const toDateValid = isDateValueValid(staged.toDate);
  const dateOrderInvalid =
    fromDateValid &&
    toDateValid &&
    Boolean(staged.toDate && staged.fromDate && staged.toDate < staged.fromDate);
  const customDateInvalid =
    staged.dateWindow === 'custom' && (!fromDateValid || !toDateValid || dateOrderInvalid);

  const updateStaged = <K extends keyof ExploreFilterValues>(
    key: K,
    value: ExploreFilterValues[K],
  ) => setStaged((current) => ({ ...current, [key]: value }));

  const toggleVibe = (value: ActivityVibeTag) => {
    const next = staged.vibe.includes(value)
      ? staged.vibe.filter((tag) => tag !== value)
      : [...staged.vibe, value];
    updateStaged('vibe', next);
  };

  const fromDateError =
    staged.dateWindow === 'custom' && !fromDateValid ? 'Enter a valid date as YYYY-MM-DD.' : null;
  const toDateError =
    staged.dateWindow === 'custom' && dateOrderInvalid
      ? 'End date must be on or after the start date.'
      : staged.dateWindow === 'custom' && !toDateValid
        ? 'Enter a valid date as YYYY-MM-DD.'
        : null;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      headerAction={
        <Button
          label="Reset all"
          compact
          variant="tertiary"
          onPress={() =>
            setStaged((current) => ({
              ...copyFilters(DEFAULT_EXPLORE_FILTERS),
              q: current.q,
              sort: current.sort,
            }))
          }
          testID="explore-filter-reset"
        />
      }
      maxHeightRatio={0.92}
      testID="explore-filter-sheet"
    >
      <ScrollView
        style={styles.optionsScroll}
        contentContainerStyle={styles.optionsContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FilterSection title="Category">
          <View style={styles.chips}>
            {CATEGORY_OPTIONS.map((option) => (
              <FilterChip
                key={option.slug ?? 'all'}
                label={option.label}
                selected={staged.categorySlug === option.slug}
                tone="secondary"
                onPress={() => updateStaged('categorySlug', option.slug)}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="Date window">
          <View style={styles.chips}>
            {DATE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={staged.dateWindow === option.value}
                tone="secondary"
                onPress={() => {
                  updateStaged('dateWindow', option.value);
                  if (option.value !== 'custom') {
                    setStaged((current) => ({
                      ...current,
                      fromDate: undefined,
                      toDate: undefined,
                    }));
                  }
                }}
              />
            ))}
          </View>
          {staged.dateWindow === 'custom' ? (
            <View style={styles.dateFields}>
              <TextInputField
                label="From"
                value={staged.fromDate ?? ''}
                onChangeText={(value) => updateStaged('fromDate', value)}
                placeholder="YYYY-MM-DD"
                maxLength={10}
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
                autoCorrect={false}
                errorMessage={fromDateError}
                testID="explore-filter-from-date"
              />
              <TextInputField
                label="To"
                value={staged.toDate ?? ''}
                onChangeText={(value) => updateStaged('toDate', value)}
                placeholder="YYYY-MM-DD"
                maxLength={10}
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
                autoCorrect={false}
                errorMessage={toDateError}
                testID="explore-filter-to-date"
              />
            </View>
          ) : null}
        </FilterSection>

        <FilterSection title="Distance">
          <View style={styles.chips}>
            {DISTANCE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={staged.radiusKm === option.value}
                tone="secondary"
                onPress={() => updateStaged('radiusKm', option.value)}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="My interests">
          <FilterChip
            label="Match my interests"
            selected={staged.matchInterests}
            tone="secondary"
            iconName="check"
            onPress={() => updateStaged('matchInterests', !staged.matchInterests)}
          />
        </FilterSection>

        <FilterSection title="Cost type">
          <View style={styles.chips}>
            {COST_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={staged.costType === option.value}
                tone="secondary"
                onPress={() => updateStaged('costType', option.value)}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="Vibe">
          <View style={styles.chips}>
            {VIBE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={staged.vibe.includes(option.value)}
                tone="secondary"
                onPress={() => toggleVibe(option.value)}
              />
            ))}
          </View>
        </FilterSection>
        {customDateInvalid ? (
          <Text
            accessibilityRole="alert"
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
          >
            Choose a valid date range before applying these filters.
          </Text>
        ) : null}
      </ScrollView>
      <Button
        label="Apply filters"
        fullWidth
        disabled={customDateInvalid}
        onPress={() => {
          onApply(copyFilters(staged));
          onClose();
        }}
        testID="explore-filter-apply"
      />
    </BottomSheet>
  );
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  optionsScroll: {
    maxHeight: 470,
  },
  optionsContent: {
    gap: 20,
    paddingVertical: 4,
  },
  section: {
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateFields: {
    gap: 12,
  },
});
