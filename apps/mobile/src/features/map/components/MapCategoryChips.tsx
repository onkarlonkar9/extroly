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
import { AppIcon } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface CategoryChip {
  slug: string;
  label: string;
  icon: string;
  color: string;
}

interface MapCategoryChipsProps {
  categories: CategoryChip[];
  selectedCategories: string[];
  onToggleCategory: (slug: string | null) => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MapCategoryChips({
  categories,
  selectedCategories,
  onToggleCategory,
}: MapCategoryChipsProps) {
  const { colors, fontsLoaded } = useTheme();

  const hasSelection = selectedCategories.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: 'transparent' }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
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
      </ScrollView>
    </View>
  );
}

interface CategoryChipItemProps {
  label: string;
  icon: string;
  color: string;
  isActive: boolean;
  onPress: () => void;
  fontsLoaded: boolean;
  colors: any;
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
        },
        animatedStyle,
      ]}
    >
      <AppIcon
        name={icon}
        size={18}
        color={isActive ? '#FFFFFF' : colors.onSurfaceVariant}
      />
      <Text
        style={[
          getTextStyle('label-md', fontsLoaded),
          {
            color: isActive ? '#FFFFFF' : colors.onSurfaceVariant,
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
    bottom: 16,
    left: 0,
    right: 0,
    height: 56,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1.5,
    marginRight: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
});
