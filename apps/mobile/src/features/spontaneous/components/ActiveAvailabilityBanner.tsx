import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import type { SpontaneousAvailabilityDto } from '@extroly/contracts';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { AppIcon } from '../../../shared/components';
import { useDeactivateSpontaneous } from '../hooks/useSpontaneousMutations';

const MOOD_EMOJI: Record<string, string> = {
  coffee: '☕',
  walk: '🚶',
  badminton: '🏸',
  board_games: '🎲',
  coworking: '💼',
  chill: '😌',
};

function getTimeRemaining(expiresAt: string): string {
  const now = new Date();
  const expires = new Date(expiresAt);
  const diffMs = expires.getTime() - now.getTime();

  if (diffMs <= 0) return 'Expired';

  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return `${hours}h ${remainingMinutes}m left`;
  }
  return `${minutes}m left`;
}

export interface ActiveAvailabilityBannerProps {
  availability: SpontaneousAvailabilityDto;
}

export function ActiveAvailabilityBanner({
  availability,
}: ActiveAvailabilityBannerProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded } = useTheme();
  const deactivateMutation = useDeactivateSpontaneous();
  const [timeRemaining, setTimeRemaining] = useState(() => getTimeRemaining(availability.expiresAt));

  // Update countdown every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining(getTimeRemaining(availability.expiresAt));
    }, 60_000);

    return () => clearInterval(interval);
  }, [availability.expiresAt]);

  const moodEmoji = MOOD_EMOJI[availability.moodTag] || '🎉';

  const handleEndAvailability = async () => {
    try {
      await deactivateMutation.mutateAsync();
    } catch (error) {
      console.error('Failed to end availability:', error);
    }
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.tertiaryContainer, borderColor: colors.tertiary },
        elevation.level2,
      ]}
    >
      <View style={styles.leftSection}>
        {/* Live Indicator */}
        <View style={[styles.liveIndicator, { backgroundColor: colors.tertiary }]}>
          <View style={[styles.pulseDot, { backgroundColor: colors.onTertiary }]} />
        </View>

        {/* Status Text */}
        <View style={styles.textSection}>
          <View style={styles.statusRow}>
            <Text
              style={[
                getTextStyle('label-md', fontsLoaded),
                { color: colors.onTertiaryContainer, fontWeight: '600' },
              ]}
            >
              🟢 You're Live
            </Text>
            <Text style={styles.separator}>•</Text>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onTertiaryContainer }]}>
              {moodEmoji} {availability.moodTag.replace('_', ' ')}
            </Text>
          </View>
          <Text
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onTertiaryContainer }]}
          >
            {timeRemaining} in {availability.neighborhoodName}
          </Text>
        </View>
      </View>

      {/* End Button */}
      <Pressable
        onPress={handleEndAvailability}
        disabled={deactivateMutation.isPending}
        style={({ pressed }) => [
          styles.endButton,
          {
            backgroundColor: colors.tertiary,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
        hitSlop={8}
      >
        {deactivateMutation.isPending ? (
          <ActivityIndicator size="small" color={colors.onTertiary} />
        ) : (
          <>
            <AppIcon name="cancel" size={18} color={colors.onTertiary} />
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onTertiary, fontWeight: '600' },
              ]}
            >
              End
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    gap: 12,
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  liveIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  textSection: {
    flex: 1,
    gap: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  separator: {
    fontSize: 12,
    opacity: 0.6,
  },
  endButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
});
