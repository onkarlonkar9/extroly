import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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

export interface MapLiveDockProps {
  spontaneousUsers: MapSpontaneousUser[];
  selectedUserId: string | null;
  onSelectUser: (user: MapSpontaneousUser) => void;
  isLive: boolean;
  onPressGhostOrLive: () => void;
  inViewCount: number;
  onPressInView?: () => void;
  bottomOffset?: number;
}

export function MapLiveDock({
  spontaneousUsers,
  selectedUserId,
  onSelectUser,
  isLive,
  onPressGhostOrLive,
  inViewCount,
  onPressInView,
  bottomOffset = 18,
}: MapLiveDockProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();

  return (
    <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={
            isLive
              ? "I'm Free Now is live on the map. Tap to manage or turn off."
              : "Ghost Mode active. Tap to open I'm Free Now."
          }
          onPress={onPressGhostOrLive}
          style={({ pressed }) => [
            styles.pill,
            elevation.level2,
            {
              backgroundColor: isLive ? colors.tertiaryContainer : colors.surfaceContainerLowest,
              borderColor: isLive ? colors.tertiary : colors.outlineVariant,
              borderRadius: radii.full,
            },
            pressed && styles.pressed,
          ]}
          testID="map-live-ghost-pill"
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: isLive ? colors.tertiary : colors.outline },
            ]}
          />
          <AppIcon
            name={isLive ? 'share_location' : 'visibility_off'}
            size={16}
            color={isLive ? colors.onTertiaryContainer : colors.onSurfaceVariant}
          />
          <Text
            style={[
              getTextStyle('label-md', fontsLoaded),
              { color: isLive ? colors.onTertiaryContainer : colors.onSurface },
            ]}
          >
            {isLive ? 'Free Now · Live' : 'Ghost Mode'}
          </Text>
        </Pressable>

        {onPressInView && inViewCount > 0 ? (
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Browse ${inViewCount} plans visible on map`}
            onPress={onPressInView}
            style={({ pressed }) => [
              styles.pill,
              elevation.level2,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
                borderRadius: radii.full,
              },
              pressed && styles.pressed,
            ]}
            testID="map-live-in-view-pill"
          >
            <AppIcon name="view_agenda" size={16} color={colors.primary} />
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              {inViewCount} in view
            </Text>
          </Pressable>
        ) : null}

        {spontaneousUsers.map((user) => {
          const selected = selectedUserId === user.userId;
          const emoji = MOOD_EMOJI[user.moodTag] ?? '✨';
          const firstName = user.displayName.trim().split(/\s+/)[0] || user.displayName;
          return (
            <Pressable
              key={user.userId}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${user.displayName} is free now in ${user.neighborhoodName}`}
              onPress={() => onSelectUser(user)}
              style={({ pressed }) => [
                styles.userChip,
                elevation.level2,
                {
                  backgroundColor: selected
                    ? colors.tertiaryContainer
                    : colors.surfaceContainerLowest,
                  borderColor: selected ? colors.tertiary : colors.outlineVariant,
                  borderRadius: radii.full,
                },
                pressed && styles.pressed,
              ]}
              testID={`map-live-user-${user.userId}`}
            >
              <View
                style={[
                  styles.avatarRing,
                  {
                    borderColor: colors.tertiary,
                    backgroundColor: colors.tertiaryContainer,
                  },
                ]}
              >
                {user.avatarUrl ? (
                  <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
                ) : (
                  <AppIcon name="person" size={14} color={colors.onTertiaryContainer} />
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  getTextStyle('label-md', fontsLoaded),
                  {
                    color: selected ? colors.onTertiaryContainer : colors.onSurface,
                  },
                ]}
              >
                {emoji} {firstName}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 44,
  },
  scrollContent: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  userChip: {
    minHeight: 40,
    paddingLeft: 6,
    paddingRight: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  avatarRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  pressed: {
    opacity: 0.82,
  },
});
