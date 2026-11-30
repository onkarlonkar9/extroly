import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../shared/components/AppIcon';
import { FilterChip } from '../../../shared/components/FilterChip';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function CapacityStepper({
  value,
  onChange,
  minimum = 2,
  maximum = 30,
}: {
  value: number;
  onChange: (value: number) => void;
  minimum?: number;
  maximum?: number;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii, spacing } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel="Decrease activity capacity"
          accessibilityState={{ disabled: value <= minimum }}
          disabled={value <= minimum}
          onPress={() => onChange(Math.max(minimum, value - 1))}
          style={[
            styles.stepButton,
            { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
          ]}
        >
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onPrimary }]}>
            −
          </Text>
        </Pressable>
        <View
          accessibilityRole="adjustable"
          accessibilityLabel={`${value} spots total including host`}
        >
          <Text
            allowFontScaling
            accessibilityLiveRegion="polite"
            style={[
              getTextStyle('display-lg-mobile', fontsLoaded),
              { color: colors.onSurface, textAlign: 'center' },
            ]}
          >
            {value}
          </Text>
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            spots total
          </Text>
        </View>
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel="Increase activity capacity"
          accessibilityState={{ disabled: value >= maximum }}
          disabled={value >= maximum}
          onPress={() => onChange(Math.min(maximum, value + 1))}
          style={[
            styles.stepButton,
            { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
          ]}
        >
          <AppIcon name="add" color={colors.onPrimary} size={22} />
        </Pressable>
      </View>
      <Text
        style={[
          getTextStyle('body-sm', fontsLoaded),
          styles.hostNote,
          { color: colors.onSurfaceVariant, marginTop: spacing.gutterSm },
        ]}
      >
        Host counts as 1
      </Text>
      <View style={styles.presets}>
        {[4, 6, 8, 12].map((count) => (
          <FilterChip
            key={count}
            label={String(count)}
            selected={value === count}
            disabled={count < minimum || count > maximum}
            onPress={() => onChange(count)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 10 },
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
  stepButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  hostNote: { textAlign: 'center' },
  presets: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
});
