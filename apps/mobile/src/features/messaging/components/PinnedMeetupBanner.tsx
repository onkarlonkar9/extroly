import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface PinnedMeetupBannerProps {
  venueName: string;
  startTime: string;
  onPress: () => void;
}

function formatMeetupTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export function PinnedMeetupBanner({
  venueName,
  startTime,
  onPress,
}: PinnedMeetupBannerProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Meetup at ${venueName}, ${formatMeetupTime(startTime)}. View plan details.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        {
          backgroundColor: colors.secondaryContainer,
          borderRadius: radii.xl,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
      testID="pinned-meetup-banner"
    >
      <AppIcon name="location_on" size={20} color={colors.onSecondaryContainer} />
      <View style={styles.copy}>
        <Text
          style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSecondaryContainer }]}
        >
          Meetup
        </Text>
        <Text
          numberOfLines={2}
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurface }]}
        >
          {venueName} · {formatMeetupTime(startTime)}
        </Text>
      </View>
      <AppIcon name="chevron_right" size={18} color={colors.onSecondaryContainer} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 62,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  copy: { flex: 1, gap: 2 },
});
