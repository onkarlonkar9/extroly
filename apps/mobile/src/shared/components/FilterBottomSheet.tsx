import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { ActivityVibeTag } from '@extroly/contracts';
import { CANONICAL_CATEGORIES, VIBE_OPTION_SPECS } from '../models/categories';
import {
  DEFAULT_EXPLORE_FILTERS,
  type ExploreCostType,
  type ExploreDateWindow,
  type ExploreFilterValues,
  type ExploreRadiusKm,
} from '../models/explore';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { FilterChip } from './FilterChip';
import { TextInputField } from './TextInputField';

const CATEGORY_OPTIONS: readonly {
  slug: string | undefined;
  label: string;
  iconName: AppIconName;
}[] = [
  { slug: undefined, label: 'All categories', iconName: 'apps' },
  ...CANONICAL_CATEGORIES.map((category) => ({
    slug: category.slug,
    label: category.label,
    iconName: category.iconName,
  })),
];

const DATE_OPTIONS: readonly {
  value: ExploreDateWindow;
  label: string;
  iconName: AppIconName;
}[] = [
  { value: 'any', label: 'Anytime', iconName: 'schedule' },
  { value: 'today', label: 'Today', iconName: 'event' },
  { value: 'tonight', label: 'Tonight', iconName: 'nights_stay' },
  { value: 'tomorrow', label: 'Tomorrow', iconName: 'event_available' },
  { value: 'weekend', label: 'This weekend', iconName: 'weekend' },
  { value: 'custom', label: 'Custom dates', iconName: 'calendar_month' },
];

const DISTANCE_OPTIONS: readonly {
  value: ExploreRadiusKm;
  label: string;
  iconName: AppIconName;
}[] = [
  { value: '2', label: '2 km', iconName: 'near_me' },
  { value: '5', label: '5 km', iconName: 'near_me' },
  { value: '10', label: '10 km', iconName: 'location_on' },
  { value: '15', label: '15 km', iconName: 'location_on' },
  { value: 'city', label: 'All Pune', iconName: 'public' },
];

const VIBE_OPTIONS = VIBE_OPTION_SPECS;

const COST_OPTIONS: readonly {
  value: ExploreCostType;
  label: string;
  iconName: AppIconName;
}[] = [
  { value: 'all', label: 'All costs', iconName: 'payments' },
  { value: 'free', label: 'Free', iconName: 'redeem' },
  { value: 'shared', label: 'Shared / venue cost', iconName: 'group' },
];

export interface FilterBottomSheetProps {
  visible: boolean;
  filters: ExploreFilterValues;
  matchingCount?: number;
  onClose: () => void;
  onApply: (filters: ExploreFilterValues) => void;
}

function copyFilters(filters: ExploreFilterValues): ExploreFilterValues {
  return { ...filters, vibe: [...filters.vibe] };
}

function filtersMatch(a: ExploreFilterValues, b: ExploreFilterValues): boolean {
  if (
    a.categorySlug !== b.categorySlug ||
    a.dateWindow !== b.dateWindow ||
    a.fromDate !== b.fromDate ||
    a.toDate !== b.toDate ||
    a.radiusKm !== b.radiusKm ||
    a.costType !== b.costType ||
    a.matchInterests !== b.matchInterests ||
    a.vibe.length !== b.vibe.length
  ) {
    return false;
  }
  const setA = new Set(a.vibe);
  return b.vibe.every((tag) => setA.has(tag));
}

function isDateValueValid(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function FilterBottomSheet({
  visible,
  filters,
  matchingCount,
  onClose,
  onApply,
}: FilterBottomSheetProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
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
    staged.dateWindow === 'custom' && !fromDateValid ? 'Enter YYYY-MM-DD' : null;
  const toDateError =
    staged.dateWindow === 'custom' && dateOrderInvalid
      ? 'Must be on/after start date'
      : staged.dateWindow === 'custom' && !toDateValid
        ? 'Enter YYYY-MM-DD'
        : null;

  const distanceLabel =
    staged.radiusKm === 'city' ? 'All Pune' : `Within ${staged.radiusKm} km`;
  const stagedMatchesApplied = filtersMatch(staged, filters);
  const ctaLabel =
    stagedMatchesApplied && typeof matchingCount === 'number'
      ? `Show ${matchingCount} matching ${matchingCount === 1 ? 'plan' : 'plans'}`
      : 'Apply filters';

  const scrollMaxHeight = Math.max(240, Math.round(windowHeight * 0.56));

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
      maxHeightRatio={0.9}
      testID="explore-filter-sheet"
    >
      <ScrollView
        style={[styles.optionsScroll, { maxHeight: scrollMaxHeight }]}
        contentContainerStyle={styles.optionsContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FilterSection title="Category" iconName="category">
          <View style={styles.chips}>
            {CATEGORY_OPTIONS.map((option) => (
              <FilterChip
                key={option.slug ?? 'all'}
                label={option.label}
                iconName={option.iconName}
                selected={staged.categorySlug === option.slug}
                tone="secondary"
                onPress={() => updateStaged('categorySlug', option.slug)}
                testID={`filter-category-${option.slug ?? 'all'}`}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="Date window" iconName="event">
          <View style={styles.chips}>
            {DATE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                iconName={option.iconName}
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
                testID={`filter-date-${option.value}`}
              />
            ))}
          </View>
          {staged.dateWindow === 'custom' ? (
            <View style={styles.dateFieldsRow}>
              <View style={styles.dateFieldHalf}>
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
              </View>
              <View style={styles.dateFieldHalf}>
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
            </View>
          ) : null}
        </FilterSection>

        <FilterSection title="Distance" iconName="near_me" rightLabel={distanceLabel}>
          <View style={styles.chips}>
            {DISTANCE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                iconName={option.iconName}
                selected={staged.radiusKm === option.value}
                tone="secondary"
                onPress={() => updateStaged('radiusKm', option.value)}
                testID={`filter-distance-${option.value}`}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="My interests" iconName="interests">
          <View style={styles.chips}>
            <FilterChip
              label="Match my interests"
              iconName="interests"
              selected={staged.matchInterests}
              tone="secondary"
              onPress={() => updateStaged('matchInterests', !staged.matchInterests)}
              testID="filter-match-interests"
            />
          </View>
        </FilterSection>

        <FilterSection title="Cost type" iconName="payments">
          <View style={styles.chips}>
            {COST_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                iconName={option.iconName}
                selected={staged.costType === option.value}
                tone="secondary"
                onPress={() => updateStaged('costType', option.value)}
                testID={`filter-cost-${option.value}`}
              />
            ))}
          </View>
        </FilterSection>

        <FilterSection title="Vibe" iconName="auto_awesome">
          <View style={styles.chips}>
            {VIBE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                iconName={option.iconName}
                selected={staged.vibe.includes(option.value)}
                tone="secondary"
                onPress={() => toggleVibe(option.value)}
                testID={`filter-vibe-${option.value}`}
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
        label={ctaLabel}
        iconName="check"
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
  iconName,
  rightLabel,
  children,
}: {
  title: string;
  iconName: AppIconName;
  rightLabel?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleGroup}>
          <AppIcon name={iconName} size={17} color={colors.primary} />
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            {title}
          </Text>
        </View>
        {rightLabel ? (
          <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.primary }]}>
            {rightLabel}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  optionsScroll: {
    flexShrink: 1,
  },
  optionsContent: {
    gap: 18,
    paddingVertical: 4,
    paddingBottom: 8,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateFieldsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateFieldHalf: {
    flex: 1,
    minWidth: 0,
  },
});
