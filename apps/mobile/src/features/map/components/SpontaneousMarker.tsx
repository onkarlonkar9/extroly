import React from 'react';
import { Pressable, StyleSheet, Text, View, Image } from 'react-native';
import { AppIcon } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { MapSpontaneousUser } from '../api/mapApi';

const MOOD_EMOJI: Record<string, string> = {
  coffee: '☕',
  walk: '🚶',
  badminton: '🏸',
  board_games: '🎲',
  coworking: '💼',
  chill: '😌',
};

const MOOD_LABELS: Record<string, string> = {
  coffee: 'Coffee',
  walk: 'Walk',
  badminton: 'Badminton',
  board_games: 'Board Games',
  coworking: 'Co-working',
  chill: 'Chill',
};

export function SpontaneousMarker({
  user,
  selected,
  onPress,
}: {
  user: MapSpontaneousUser;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const emoji = MOOD_EMOJI[user.moodTag] ?? '🎉';
  const label = MOOD_LABELS[user.moodTag] ?? user.moodTag;

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${user.displayName} is free now for ${label}, ${user.neighborhoodName}`}
      accessibilityHint="Opens user profile"
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          transform: [{ scale: selected ? 1.1 : pressed ? 0.95 : 1 }],
        },
      ]}
    >
      {/* Avatar with green pulse border */}
      <View
        style={[
          styles.avatarContainer,
          elevation.level3,
          {
            backgroundColor: colors.tertiary,
            borderColor: selected ? colors.tertiary : colors.tertiaryContainer,
            borderRadius: radii.full,
          },
        ]}
      >
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: colors.tertiaryContainer }]}>
            <AppIcon name="person" size={18} color={colors.onTertiaryContainer} />
          </View>
        )}
        {/* Pulse animation indicator */}
        <View style={[styles.pulseDot, { backgroundColor: colors.tertiary }]} />
      </View>

      {/* Mood badge */}
      {!selected && (
        <View
          style={[
            styles.moodBadge,
            elevation.level2,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderRadius: radii.sm,
            },
          ]}
        >
          <Text style={styles.emoji}>{emoji}</Text>
        </View>
      )}

      {/* Expanded info when selected */}
      {selected && (
        <View
          style={[
            styles.infoCard,
            elevation.level3,
            {
              backgroundColor: colors.tertiaryContainer,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              getTextStyle('label-md', fontsLoaded),
              styles.name,
              { color: colors.onTertiaryContainer },
            ]}
          >
            {user.displayName}
          </Text>
          <View style={styles.moodRow}>
            <Text style={styles.emoji}>{emoji}</Text>
            <Text
              numberOfLines={1}
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onTertiaryContainer },
              ]}
            >
              {label}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 4,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  moodBadge: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -8,
  },
  emoji: {
    fontSize: 16,
  },
  infoCard: {
    minWidth: 140,
    maxWidth: 180,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
    gap: 4,
  },
  name: {
    textAlign: 'center',
  },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
