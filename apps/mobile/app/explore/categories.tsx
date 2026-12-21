import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppIcon,
  EditorialIllustration,
  IconButton,
  PillBadge,
  type AppIconName,
} from '../../src/shared/components';
import { type IllustrationKey } from '../../src/shared/assets/illustrations';
import { useExploreFilterStore } from '../../src/features/explore/store/exploreFilterStore';
import { useOwnProfileQuery } from '../../src/features/profile/hooks/useProfileQueries';
import { useHomeFeed } from '../../src/features/home/hooks/useHomeFeed';
import { getTextStyle, useTheme } from '../../src/shared/theme';

interface CategoryTileSpec {
  slug: string;
  label: string;
  subtitle: string;
  iconName: AppIconName;
  illustration: IllustrationKey;
}

const ALL_CATEGORIES: readonly CategoryTileSpec[] = [
  {
    slug: 'cafes',
    label: 'Food & Coffee',
    subtitle: 'Filter coffee, chai & cafe chats',
    iconName: 'local_cafe',
    illustration: 'cover_cafes',
  },
  {
    slug: 'sports',
    label: 'Sports & Courts',
    subtitle: 'Badminton, running & friendly sets',
    iconName: 'sports_tennis',
    illustration: 'cover_sports',
  },
  {
    slug: 'creative',
    label: 'Art & Sketching',
    subtitle: 'Sketch walks, pottery & painting',
    iconName: 'palette',
    illustration: 'cover_creative',
  },
  {
    slug: 'outdoors',
    label: 'Treks & Nature',
    subtitle: 'Tekdi walks, lake birding & hills',
    iconName: 'hiking',
    illustration: 'cover_outdoors',
  },
  {
    slug: 'board-games',
    label: 'Board Games',
    subtitle: 'Catan nights, chess & tabletop clubs',
    iconName: 'casino',
    illustration: 'cover_board_games',
  },
  {
    slug: 'wellness',
    label: 'Wellness',
    subtitle: 'Breathwork, yoga & sunrise resets',
    iconName: 'self_improvement',
    illustration: 'cover_wellness',
  },
  {
    slug: 'books-film',
    label: 'Books & Films',
    subtitle: 'Book swaps, indie screenings & critiques',
    iconName: 'menu_book',
    illustration: 'cover_books_film',
  },
  {
    slug: 'tech-social',
    label: 'Tech & Social',
    subtitle: 'Co-working sessions & indie builders',
    iconName: 'bolt',
    illustration: 'cover_tech_social',
  },
];

export default function CategoryLandingScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const profile = useOwnProfileQuery();
  const homeFeed = useHomeFeed(profile.data?.neighborhood?.id, profile.data?.discoveryRadiusKm, Boolean(profile.data));
  const applyFilters = useExploreFilterStore((state) => state.applyFilters);
  const filters = useExploreFilterStore();

  const openCategory = (slug: string) => {
    applyFilters({
      q: '',
      categorySlug: slug,
      dateWindow: 'any',
      fromDate: undefined,
      toDate: undefined,
      radiusKm: filters.radiusKm,
      costType: 'all',
      vibe: [],
      matchInterests: false,
      sort: filters.sort,
    });
    router.push(`/(tabs)/explore?categorySlug=${slug}` as Href);
  };

  const countForSlug = (slug: string): number => {
    const categories = homeFeed.data?.categories ?? [];
    const match = categories.find((c) => c.slug === slug) as { activeCount?: number } | undefined;
    return match?.activeCount ?? 0;
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}
      testID="screen-category-landing"
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            borderBottomColor: colors.outlineVariant,
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <IconButton
          iconName="arrow_back"
          accessibilityLabel="Back to Explore"
          surface="neutral"
          onPress={() => router.back()}
        />
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          Browse Categories
        </Text>
        <IconButton
          iconName="search"
          accessibilityLabel="Search categories"
          surface="neutral"
          onPress={() => router.replace('/(tabs)/explore' as Href)}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel="Featured category Food & Filter Coffee"
          onPress={() => openCategory('cafes')}
          style={({ pressed }) => [
            styles.featuredCard,
            { borderRadius: radii['2xl'], borderColor: colors.outlineVariant },
            pressed && styles.pressed,
          ]}
          testID="category-featured-banner"
        >
          <EditorialIllustration name="cover_cafes" width="100%" height={164} borderRadius={0} />
          <View style={[styles.featuredScrim, { backgroundColor: colors.scrimHero }]} />
          <View style={styles.featuredCopyRow}>
            <View style={styles.featuredTextCol}>
              <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onPrimary }]}>
                FEATURED IN PUNE
              </Text>
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onPrimary }]}>
                Food & Filter Coffee
              </Text>
            </View>
            <PillBadge label="Explore" tone="inverse" />
          </View>
        </Pressable>

        <View style={styles.section}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            All categories
          </Text>
          <View style={styles.grid}>
            {ALL_CATEGORIES.map((tile, index) => {
              const count = countForSlug(tile.slug);
              const isHighlighted = index === 0;
              return (
                <Pressable
                  key={tile.slug}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`Browse ${tile.label}`}
                  onPress={() => openCategory(tile.slug)}
                  style={({ pressed }) => [
                    styles.tileCard,
                    {
                      borderRadius: radii['2xl'],
                      backgroundColor: isHighlighted
                        ? colors.secondaryContainer
                        : colors.surfaceContainerLow,
                      borderColor: isHighlighted ? colors.primary : colors.outlineVariant,
                    },
                    pressed && styles.pressed,
                  ]}
                  testID={`category-tile-${tile.slug}`}
                >
                  <View style={styles.tileThumbWrap}>
                    <EditorialIllustration
                      name={tile.illustration}
                      width="100%"
                      height={76}
                      borderRadius={radii.md}
                    />
                  </View>
                  <View style={styles.tileHeaderRow}>
                    <AppIcon
                      name={tile.iconName}
                      size={22}
                      color={isHighlighted ? colors.onSecondaryContainer : colors.primary}
                    />
                    {count > 0 ? (
                      <PillBadge label={`${count}`} tone="secondary" />
                    ) : null}
                  </View>
                  <View style={styles.tileTextGroup}>
                    <Text
                      style={[
                        getTextStyle('title-sm', fontsLoaded),
                        { color: isHighlighted ? colors.onSecondaryContainer : colors.onSurface },
                      ]}
                    >
                      {tile.label}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        {
                          color: isHighlighted
                            ? colors.onSecondaryContainer
                            : colors.onSurfaceVariant,
                        },
                      ]}
                    >
                      {tile.subtitle}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 22,
  },
  featuredCard: {
    height: 164,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  featuredScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  featuredCopyRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  featuredTextCol: {
    flex: 1,
    gap: 2,
  },
  section: { gap: 12 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tileCard: {
    width: '47.5%',
    minWidth: 140,
    flexGrow: 1,
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  tileThumbWrap: { overflow: 'hidden' },
  tileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileTextGroup: { gap: 2 },
  pressed: { opacity: 0.85 },
});
