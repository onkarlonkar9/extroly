/**
 * Snapchat-style activity & cluster pin markers.
 * Uses canonical DB category colors/icons, confirmed viewer badges, and multi-category cluster rings.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { useTheme } from '../../../shared/theme';
import { getMapCategoryColor, resolveMapCategory } from '../mapboxStyle';

export interface SnapchatStylePinProps {
  categorySlug: string;
  categoryColor?: string;
  categoryIcon?: string;
  timeLabel: string;
  isUrgent: boolean;
  spotsLeft: number;
  totalSpots: number;
  selected?: boolean;
  viewerStatus?: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
}

function resolvePinIcon(categorySlug: string, categoryIcon?: string): AppIconName {
  const canonical = resolveMapCategory(categorySlug);
  if (canonical.icon !== 'place') return canonical.icon;
  if (categoryIcon && (APP_ICON_NAMES as readonly string[]).includes(categoryIcon)) {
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
  selected = false,
  viewerStatus = 'NONE',
}: SnapchatStylePinProps): React.JSX.Element {
  const { colors } = useTheme();
  const canonical = resolveMapCategory(categorySlug);
  const pinColor = canonical.label !== 'Plan' ? canonical.color : categoryColor || colors.primaryContainer;
  const icon = resolvePinIcon(categorySlug, categoryIcon);
  const showSpotsWarning = spotsLeft <= 2 && spotsLeft > 0;
  const isConfirmed = viewerStatus === 'HOST' || viewerStatus === 'JOINED';

  return (
    <View style={[styles.container, selected && styles.selectedScale]}>
      {selected ? (
        <View
          style={[
            styles.selectedHalo,
            { backgroundColor: colors.primaryContainer, borderColor: colors.primary },
          ]}
        />
      ) : null}

      <View
        style={[
          styles.pinCircle,
          {
            backgroundColor: pinColor,
            borderColor: selected ? colors.primary : colors.onPrimary,
            borderWidth: selected ? 3 : 2.5,
            shadowColor: colors.shadow,
          },
        ]}
      >
        {isConfirmed ? (
          <View
            style={[
              styles.confirmedBadge,
              { backgroundColor: colors.tertiary, borderColor: colors.onPrimary },
            ]}
          >
            <AppIcon name="check" size={10} color={colors.onTertiary} />
          </View>
        ) : isUrgent ? (
          <View
            style={[
              styles.urgentDot,
              { backgroundColor: colors.error, borderColor: colors.onPrimary },
            ]}
          />
        ) : null}

        <AppIcon name={icon} size={22} color={colors.onPrimary} />

        <View
          style={[
            styles.timeBadge,
            { backgroundColor: selected ? colors.primary : colors.scrimHero },
          ]}
        >
          <Text style={[styles.timeBadgeText, { color: colors.onPrimary }]}>{timeLabel}</Text>
        </View>

        {showSpotsWarning ? (
          <View
            style={[
              styles.spotsBadge,
              { backgroundColor: colors.warning, borderColor: colors.onPrimary },
            ]}
          >
            <Text style={[styles.spotsBadgeText, { color: colors.onPrimary }]}>{spotsLeft}</Text>
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.pinStem,
          { backgroundColor: selected ? colors.primary : colors.outlineVariant },
        ]}
      />
    </View>
  );
}

export function SnapchatStyleClusterPin({
  count,
  categoryMix,
}: {
  count: number;
  categoryMix: string[];
}): React.JSX.Element {
  const { colors } = useTheme();
  const size = count >= 15 ? 64 : count >= 6 ? 58 : 52;
  const ringColors = categoryMix
    .slice(0, 3)
    .map((slug) => getMapCategoryColor(slug))
    .filter(Boolean);
  const primaryRingColor = ringColors[0] ?? colors.primaryContainer;

  return (
    <View style={[styles.clusterOuter, { width: size + 14, height: size + 14 }]}>
      <View
        style={[
          styles.clusterHalo,
          {
            width: size + 14,
            height: size + 14,
            borderRadius: (size + 14) / 2,
            backgroundColor: primaryRingColor,
          },
        ]}
      />
      <View
        style={[
          styles.clusterContainer,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: primaryRingColor,
            borderColor: colors.onPrimary,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <Text style={[styles.clusterCount, { color: colors.onPrimary }]}>
          {count >= 100 ? '99+' : count}
        </Text>
        {ringColors.length > 1 ? (
          <View style={styles.mixDotsRow}>
            {ringColors.map((dotColor, index) => (
              <View
                key={`${dotColor}-${index}`}
                style={[
                  styles.mixDot,
                  { backgroundColor: dotColor, borderColor: colors.onPrimary },
                ]}
              />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  selectedScale: {
    transform: [{ scale: 1.1 }],
  },
  selectedHalo: {
    position: 'absolute',
    top: 0,
    width: 60,
    height: 60,
    borderRadius: 30,
    opacity: 0.28,
    borderWidth: 2,
  },
  pinCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 6,
  },
  urgentDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
  },
  confirmedBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '700',
  },
  pinStem: {
    width: 2,
    height: 8,
    marginTop: 2,
  },
  clusterOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterHalo: {
    position: 'absolute',
    opacity: 0.24,
  },
  clusterContainer: {
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 8,
  },
  clusterCount: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  mixDotsRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 1,
  },
  mixDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1,
  },
});
