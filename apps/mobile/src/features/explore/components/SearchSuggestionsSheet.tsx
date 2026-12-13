import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, BottomSheet, Button, SearchBar } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

const STORAGE_KEY = 'extroly:explore:recent-searches:v1';
const MAX_RECENT = 8;

const TRENDING_PUNE_QUERIES = [
  'Catan night Baner',
  'Sunday sketch walk',
  'Sinhagad sunrise trek',
  'KP run club',
  'Pottery workshop',
] as const;

export async function recordRecentExploreSearch(query: string): Promise<string[]> {
  const trimmed = query.trim().slice(0, 80);
  if (!trimmed) return [];
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(existing)
      ? existing.filter((item): item is string => typeof item === 'string')
      : [];
    const next = [trimmed, ...list.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(
      0,
      MAX_RECENT,
    );
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [trimmed];
  }
}

export interface SearchSuggestionsSheetProps {
  visible: boolean;
  initialQuery: string;
  onSelectQuery: (query: string) => void;
  onOpenCategories: () => void;
  onSelectForYou: () => void;
  onClose: () => void;
}

/**
 * Stitch `search_suggestions` overlay persisting recent searches in AsyncStorage and exposing
 * curated Pune trending topics & category shortcuts.
 */
export function SearchSuggestionsSheet({
  visible,
  initialQuery,
  onSelectQuery,
  onOpenCategories,
  onSelectForYou,
  onClose,
}: SearchSuggestionsSheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [draft, setDraft] = useState(initialQuery);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) return;
    setDraft(initialQuery);
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setRecent(parsed.filter((item): item is string => typeof item === 'string'));
        }
      })
      .catch(() => undefined);
  }, [initialQuery, visible]);

  const submitQuery = (query: string) => {
    const clean = query.trim();
    if (clean) {
      void recordRecentExploreSearch(clean).then(setRecent);
    }
    onSelectQuery(clean);
    onClose();
  };

  const clearRecent = () => {
    setRecent([]);
    void AsyncStorage.removeItem(STORAGE_KEY);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Search Pune plans"
      testID="explore-search-suggestions-sheet"
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SearchBar
          value={draft}
          onChangeText={setDraft}
          onSubmit={submitQuery}
          placeholder="Search plans, cafes, Baner..."
          accessibilityLabel="Search plans, people, communities, and venues"
          autoFocus
          testID="explore-suggestions-input"
        />

        {recent.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Recent searches
              </Text>
              <Button label="Clear" variant="tertiary" compact onPress={clearRecent} />
            </View>
            <View style={[styles.recentList, { borderColor: colors.outlineVariant }]}>
              {recent.map((term, index) => (
                <Pressable
                  key={term}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Search ${term}`}
                  onPress={() => submitQuery(term)}
                  style={({ pressed }) => [
                    styles.recentRow,
                    index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
                    pressed && { backgroundColor: colors.surfaceContainerLow },
                  ]}
                >
                  <View style={styles.recentLeft}>
                    <AppIcon name="history" size={18} color={colors.onSurfaceVariant} />
                    <Text
                      numberOfLines={1}
                      style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface, flex: 1 }]}
                    >
                      {term}
                    </Text>
                  </View>
                  <AppIcon name="north_west" size={16} color={colors.onSurfaceVariant} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.trendingHeader}>
            <AppIcon name="trending_up" size={18} color={colors.primary} />
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Trending in Pune
            </Text>
          </View>
          <View style={styles.chipsWrap}>
            {TRENDING_PUNE_QUERIES.map((tag, index) => {
              const highlighted = index === 0;
              return (
                <Pressable
                  key={tag}
                  accessible
                  accessibilityRole="button"
                  onPress={() => submitQuery(tag)}
                  style={({ pressed }) => [
                    styles.trendChip,
                    {
                      borderRadius: radii.full,
                      backgroundColor: highlighted
                        ? colors.secondaryContainer
                        : colors.surfaceContainerLow,
                      borderColor: highlighted ? colors.secondaryContainer : colors.outlineVariant,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      {
                        color: highlighted ? colors.onSecondaryContainer : colors.onSurface,
                      },
                    ]}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            Browse faster
          </Text>
          <View style={styles.quickGrid}>
            <Pressable
              accessible
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenCategories();
              }}
              style={({ pressed }) => [
                styles.quickTile,
                {
                  borderRadius: radii.lg,
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                },
                pressed && styles.pressed,
              ]}
              testID="suggestions-all-categories"
            >
              <AppIcon name="category" size={20} color={colors.primary} />
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                All categories
              </Text>
            </Pressable>
            <Pressable
              accessible
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onSelectForYou();
              }}
              style={({ pressed }) => [
                styles.quickTile,
                {
                  borderRadius: radii.lg,
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                },
                pressed && styles.pressed,
              ]}
              testID="suggestions-for-you"
            >
              <AppIcon name="auto_awesome" size={20} color={colors.secondary} />
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                For you
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 12 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recentList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  recentLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  trendingHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trendChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  quickGrid: { flexDirection: 'row', gap: 10 },
  quickTile: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pressed: { opacity: 0.82 },
});
