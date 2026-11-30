import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface CompletionProgressCardProps {
  percentage: number;
  onPress: () => void;
}

export function CompletionProgressCard({
  percentage,
  onPress,
}: CompletionProgressCardProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const progress = Math.min(100, Math.max(0, Math.round(percentage)));

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Profile is ${progress}% complete. Add profile details.`}
      accessibilityHint="Opens optional profile preferences"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      testID="profile-completion-card"
    >
      <View style={styles.copyRow}>
        <View
          style={[styles.iconWell, { backgroundColor: colors.secondary, borderRadius: radii.lg }]}
        >
          <AppIcon name="person" size={20} color={colors.onSecondary} />
        </View>
        <View style={styles.copy}>
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            Profile is {progress}% complete
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Add a few preferences to help locals find shared plans.
          </Text>
        </View>
        <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Profile completion"
        accessibilityValue={{ min: 0, max: 100, now: progress }}
        style={[
          styles.track,
          { backgroundColor: colors.surfaceContainerHigh, borderRadius: radii.full },
        ]}
      >
        <View
          style={[
            styles.fill,
            { width: `${progress}%`, backgroundColor: colors.secondary, borderRadius: radii.full },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, gap: 14 },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 3 },
  track: { height: 8, overflow: 'hidden' },
  fill: { height: '100%' },
});
