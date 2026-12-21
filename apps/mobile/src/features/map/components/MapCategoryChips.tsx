/**
 * Snapchat-style category filter chips for map view
 * Horizontal scrollable chips at bottom of map
 */
import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { getTextStyle, useTheme, type ThemeColors } from '../../../shared/theme';

export interface MapCategoryChip {
  slug: string;
  label: string;
  icon: AppIconName;
  color: string;
}

interface MapCategoryChipsProps {
  categories: MapCategoryChip[];
  selectedCategories: string[];
  onToggleCategory: (slug: string | null) => void;
  topOffset?: number;
  onOpenSearch?: () => void;
  hasSearchQuery?: boolean;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MapCategoryChips({
  categories,
  selectedCategories,
  onToggleCategory,
  topOffset = 10,
  onOpenSearch,
  hasSearchQuery = false,
  onOpenFilters,
  activeFilterCount = 0,
}: MapCategoryChipsProps) {
  const { colors, fontsLoaded } = useTheme();

  const hasSelection = selectedCategories.length > 0;

  return (
    <View style={[styles.container, { top: topOffset }]} pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.chipsContainer}>
          {onOpenSearch ? (
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel="Search plans on map"
              onPress={onOpenSearch}
              style={[
                styles.actionPill,
                {
                  backgroundColor: hasSearchQuery ? colors.primaryContainer : colors.surface,
                  borderColor: hasSearchQuery ? colors.primary : colors.outlineVariant,
                  shadowColor: colors.shadow,
                },
              ]}
              testID="explore-map-search"
            >
              <AppIcon
                name="search"
                size={18}
                color={hasSearchQuery ? colors.primary : colors.onSurfaceVariant}
              />
            </Pressable>
          ) : null}

          {onOpenFilters ? (
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Filter map plans${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''}`}
              onPress={onOpenFilters}
              style={[
                styles.actionPill,
                activeFilterCount > 0 && styles.actionPillWithCount,
                {
                  backgroundColor: activeFilterCount > 0 ? colors.primaryContainer : colors.surface,
                  borderColor: activeFilterCount > 0 ? colors.primary : colors.outlineVariant,
                  shadowColor: colors.shadow,
                },
              ]}
              testID="explore-map-open-filters"
            >
              <AppIcon
                name="tune"
                size={18}
                color={activeFilterCount > 0 ? colors.primary : colors.onSurfaceVariant}
              />
              {activeFilterCount > 0 ? (
                <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
                  {activeFilterCount}
                </Text>
              ) : null}
            </Pressable>
          ) : null}

          {/* "All" chip */}
          <CategoryChipItem
            label="All"
            icon="apps"
            color={colors.primary}
            isActive={!hasSelection}
            onPress={() => onToggleCategory(null)}
            fontsLoaded={fontsLoaded}
            colors={colors}
          />

          {/* Category chips */}
          {categories.map((category) => (
            <CategoryChipItem
              key={category.slug}
              label={category.label}
              icon={category.icon}
              color={category.color}
              isActive={selectedCategories.includes(category.slug)}
              onPress={() => onToggleCategory(category.slug)}
              fontsLoaded={fontsLoaded}
              colors={colors}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

interface CategoryChipItemProps {
  label: string;
  icon: AppIconName;
  color: string;
  isActive: boolean;
  onPress: () => void;
  fontsLoaded: boolean;
  colors: ThemeColors;
}

function CategoryChipItem({
  label,
  icon,
  color,
  isActive,
  onPress,
  fontsLoaded,
  colors,
}: CategoryChipItemProps) {
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.95, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.chip,
        {
          backgroundColor: isActive ? color : colors.surface,
          borderColor: isActive ? color : colors.outline,
          shadowColor: colors.shadow,
        },
        animatedStyle,
      ]}
    >
      <AppIcon
        name={icon}
        size={18}
        color={isActive ? colors.onPrimary : colors.onSurfaceVariant}
      />
      <Text
        style={[
          getTextStyle('label-md', fontsLoaded),
          {
            color: isActive ? colors.onPrimary : colors.onSurfaceVariant,
            marginLeft: 6,
            fontWeight: isActive ? '600' : '400',
          },
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0, // Full width now
    height: 56,
    zIndex: 50, // Above map, below header
  },
  scrollView: {
    // No flex constraints - let it scroll naturally
  },
  scrollContent: {
    paddingHorizontal: 0, // Remove padding here
  },
  chipsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 28,
  },
  actionPill: {
    height: 36,
    minWidth: 36,
    paddingHorizontal: 9,
    borderRadius: 18,
    borderWidth: 1.5,
    marginRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  actionPillWithCount: {
    gap: 4,
    paddingHorizontal: 11,
  },
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 18,
    borderWidth: 1.5,
    marginRight: 6,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
});
