import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../shared/components/AppIcon';
import { Button } from '../../../shared/components/Button';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface MeetupGateCardProps {
  unlocked: boolean;
  instructions?: string | null;
  onDirections?: () => void;
}

export function MeetupGateCard({
  unlocked,
  instructions,
  onDirections,
}: MeetupGateCardProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: unlocked ? colors.secondaryContainer : colors.surfaceContainerLow,
          borderColor: unlocked ? colors.secondary : colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      testID="meetup-gate-card"
    >
      <View
        style={[
          styles.iconCircle,
          {
            borderRadius: radii.full,
            backgroundColor: unlocked ? colors.surfaceContainerLowest : colors.surfaceContainerHigh,
          },
        ]}
      >
        <AppIcon
          name={unlocked ? 'location_on' : 'lock'}
          size={20}
          color={unlocked ? colors.onSecondaryContainer : colors.onSurfaceVariant}
        />
      </View>
      <View style={styles.copy}>
        <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
          Exact meetup point
        </Text>
        {unlocked ? (
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
            {instructions || 'The host has not added gate instructions yet.'}
          </Text>
        ) : (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            The exact gate and directions unlock after your spot is confirmed.
          </Text>
        )}
        {unlocked && onDirections ? (
          <Button
            label="Get directions"
            variant="secondary"
            iconName="directions"
            compact
            onPress={onDirections}
            style={styles.directionsButton}
            testID="meetup-directions"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderWidth: 1 },
  iconCircle: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 6 },
  directionsButton: { alignSelf: 'flex-start', marginTop: 6 },
});
