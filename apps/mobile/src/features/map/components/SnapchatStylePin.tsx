/**
 * Snapchat-style activity pin marker
 * Circular, category-colored with icon, time badge, and urgency indicators
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppIcon } from '../../../shared/components';

export interface SnapchatStylePinProps {
  categorySlug: string;
  categoryColor: string;
  categoryIcon: string;
  timeLabel: string; // "2h", "Today", "Tomorrow", "In 30m"
  isUrgent: boolean; // Filling fast / starts soon
  spotsLeft: number;
  totalSpots: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  sports: '#1D4ED8', // Cobalt blue
  'food-dining': '#F59E0B', // Amber
  'arts-crafts': '#8B5CF6', // Purple
  'outdoor-adventure': '#10B981', // Green
  'social-games': '#EC4899', // Pink
  'learning-skills': '#6366F1', // Indigo
  wellness: '#06B6D4', // Cyan
  community: '#8B5CF6', // Purple
  'nightlife-events': '#EC4899', // Pink
};

const CATEGORY_ICONS: Record<string, string> = {
  sports: 'sports_basketball',
  'food-dining': 'restaurant',
  'arts-crafts': 'palette',
  'outdoor-adventure': 'terrain',
  'social-games': 'casino',
  'learning-skills': 'school',
  wellness: 'spa',
  community: 'groups',
  'nightlife-events': 'nightlife',
};

export function SnapchatStylePin({
  categorySlug,
  categoryColor,
  categoryIcon,
  timeLabel,
  isUrgent,
  spotsLeft,
  totalSpots,
}: SnapchatStylePinProps) {
  const pinColor = CATEGORY_COLORS[categorySlug] || categoryColor || '#1D4ED8';
  const icon = CATEGORY_ICONS[categorySlug] || categoryIcon || 'place';
  const showSpotsWarning = spotsLeft <= 2 && spotsLeft > 0;
  
  return (
    <View style={styles.container}>
      {/* Main pin circle */}
      <View style={[styles.pinCircle, { backgroundColor: pinColor }]}>
        {/* Urgency dot (top-right) */}
        {isUrgent && <View style={styles.urgentDot} />}
        
        {/* Category icon */}
        <AppIcon name={icon} size={24} color="#FFFFFF" />
        
        {/* Time badge (bottom-center) */}
        <View style={styles.timeBadge}>
          <Text style={styles.timeBadgeText}>{timeLabel}</Text>
        </View>
        
        {/* Low spots warning (top-left) */}
        {showSpotsWarning && (
          <View style={styles.spotsBadge}>
            <Text style={styles.spotsBadgeText}>{spotsLeft}</Text>
          </View>
        )}
      </View>
      
      {/* Shadow pin stem (optional for depth) */}
      <View style={styles.pinStem} />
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
  const size = count >= 10 ? 64 : 56;
  const colors = categoryMix.slice(0, 3).map((slug) => CATEGORY_COLORS[slug] || '#1D4ED8');
  
  // Create gradient background color (simple average for now)
  const avgColor = colors.length > 0 ? colors[0] : '#1D4ED8';
  
  return (
    <View style={[styles.clusterContainer, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={[styles.clusterCircle, { backgroundColor: avgColor }]}>
        <Text style={styles.clusterCount}>{count >= 100 ? '99+' : count}</Text>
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
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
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
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  timeBadge: {
    position: 'absolute',
    bottom: -8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    minWidth: 32,
    alignItems: 'center',
  },
  timeBadgeText: {
    color: '#FFFFFF',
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
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotsBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  pinStem: {
    width: 2,
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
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
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 8,
  },
  clusterCount: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});
