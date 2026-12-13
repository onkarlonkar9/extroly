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
  topInset?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MapCategoryChips({
  categories,
  selectedCategories,
  onToggleCategory,
  topInset = 0,
}: MapCategoryChipsProps) {
  const { colors, fontsLoaded } = useTheme();

  const hasSelection = selectedCategories.length > 0;

  return (
    <View style={[styles.container, { 
      top: topInset + 70,
    }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.chipsContainer}>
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
    paddingLeft: 16,
    paddingRight: 100, // Extra padding at end so last chip is fully visible
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1.5,
    marginRight: 12,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
});
