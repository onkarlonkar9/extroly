import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';

export type ProfileStatKey = 'activities' | 'communities' | 'connections';

export interface ProfileStatsGridProps {
  activities: number;
  communities: number;
  connections: number;
  onPress: (key: ProfileStatKey) => void;
}

const STAT_ITEMS: { key: ProfileStatKey; label: string }[] = [
  { key: 'activities', label: 'Activities' },
  { key: 'communities', label: 'Communities' },
  { key: 'connections', label: 'Connections' },
];

export function ProfileStatsGrid({
  activities,
  communities,
  connections,
  onPress,
}: ProfileStatsGridProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const values: Record<ProfileStatKey, number> = { activities, communities, connections };

  return (
    <View style={styles.grid} testID="profile-stats-grid">
      {STAT_ITEMS.map(({ key, label }) => (
        <Pressable
          key={key}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${values[key]} total, double tap to view`}
          onPress={() => onPress(key)}
          style={({ pressed }) => [
            styles.tile,
            {
              borderRadius: radii.xl,
              backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
            },
          ]}
          testID={`profile-stat-${key}`}
        >
          <Text
            style={[
              getTextStyle('headline-sm', fontsLoaded),
              styles.value,
              { color: colors.primary, fontVariant: ['tabular-nums'] },
            ]}
          >
            {values[key]}
          </Text>
          <Text
            numberOfLines={1}
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 12,
    borderWidth: 1,
  },
  value: { fontVariant: ['tabular-nums'] },
});
