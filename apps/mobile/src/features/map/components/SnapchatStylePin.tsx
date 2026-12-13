/**
 * Snapchat-style activity pin marker
 * Circular, category-colored with icon, time badge, and urgency indicators
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { useTheme } from '../../../shared/theme';
import { getMapCategoryColor } from '../mapboxStyle';

export interface SnapchatStylePinProps {
  categorySlug: string;
  categoryColor: string;
  categoryIcon: string;
  timeLabel: string; // "2h", "Today", "Tomorrow", "In 30m"
  isUrgent: boolean; // Filling fast / starts soon
  spotsLeft: number;
  totalSpots: number;
}

const CATEGORY_ICONS: Record<string, AppIconName> = {
  sports: 'sports_soccer',
  'food-dining': 'restaurant',
  'arts-crafts': 'palette',
  'outdoor-adventure': 'landscape',
  'social-games': 'casino',
  'learning-skills': 'menu_book',
  wellness: 'self_improvement',
  community: 'groups',
  'nightlife-events': 'celebration',
};

function resolvePinIcon(categorySlug: string, categoryIcon: string): AppIconName {
  const mapped = CATEGORY_ICONS[categorySlug];
  if (mapped) return mapped;
  if ((APP_ICON_NAMES as readonly string[]).includes(categoryIcon)) {
    return categoryIcon as AppIconName;
  }
  return 'place';
}

export function SnapchatStylePin({
  categorySlug,
  categoryColor,
  categoryIcon,
  timeLabel,
  isUrgent,
  spotsLeft,
}: SnapchatStylePinProps) {
  const { colors } = useTheme();
  const pinColor = getMapCategoryColor(categorySlug) || categoryColor || colors.primaryContainer;
  const icon = resolvePinIcon(categorySlug, categoryIcon);
  const showSpotsWarning = spotsLeft <= 2 && spotsLeft > 0;

  return (
    <View style={styles.container}>
      {/* Main pin circle */}
      <View
        style={[
          styles.pinCircle,
          {
            backgroundColor: pinColor,
            borderColor: colors.onPrimary,
            shadowColor: colors.shadow,
          },
        ]}
      >
        {/* Urgency dot (top-right) */}
        {isUrgent && (
          <View
            style={[
              styles.urgentDot,
              { backgroundColor: colors.error, borderColor: colors.onPrimary },
            ]}
          />
        )}

        {/* Category icon */}
        <AppIcon name={icon} size={24} color={colors.onPrimary} />

        {/* Time badge (bottom-center) */}
        <View style={[styles.timeBadge, { backgroundColor: colors.scrimHero }]}>
          <Text style={[styles.timeBadgeText, { color: colors.onPrimary }]}>{timeLabel}</Text>
        </View>

        {/* Low spots warning (top-left) */}
        {showSpotsWarning && (
          <View
            style={[
              styles.spotsBadge,
              { backgroundColor: colors.warning, borderColor: colors.onPrimary },
            ]}
          >
            <Text style={[styles.spotsBadgeText, { color: colors.onPrimary }]}>{spotsLeft}</Text>
          </View>
        )}
      </View>

      {/* Shadow pin stem (optional for depth) */}
      <View style={[styles.pinStem, { backgroundColor: colors.outlineVariant }]} />
    </View>
  );
}

export function SnapchatStyleClusterPin({
  count,
  categoryMix,
}: {
  count: number;
  categoryMix: string[]; // Up to 3 category slugs for gradient
}) {
  const { colors } = useTheme();
  const size = count >= 10 ? 64 : 56;
  const categoryColors = categoryMix.slice(0, 3).map((slug) => getMapCategoryColor(slug));
  const avgColor = categoryColors[0] ?? colors.primaryContainer;

  return (
    <View style={[styles.clusterContainer, { width: size, height: size, borderRadius: size / 2 }]}>
      <View
        style={[
          styles.clusterCircle,
          {
            backgroundColor: avgColor,
            borderColor: colors.onPrimary,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <Text style={[styles.clusterCount, { color: colors.onPrimary }]}>
          {count >= 100 ? '99+' : count}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  pinCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 6,
  },
  urgentDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  timeBadge: {
    position: 'absolute',
    bottom: -8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    minWidth: 32,
    alignItems: 'center',
  },
  timeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  spotsBadge: {
    position: 'absolute',
    top: -6,
    left: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotsBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  pinStem: {
    width: 2,
    height: 8,
    marginTop: -2,
  },
  clusterContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 8,
  },
  clusterCount: {
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});
