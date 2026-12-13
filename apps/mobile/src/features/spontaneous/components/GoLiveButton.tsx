import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { AppIcon } from '../../../shared/components';

export interface GoLiveButtonProps {
  onPress: () => void;
  variant?: 'fab' | 'card';
}

export function GoLiveButton({ onPress, variant = 'card' }: GoLiveButtonProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();

  if (variant === 'fab') {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.tertiary,
            borderRadius: radii.full,
            opacity: pressed ? 0.9 : 1,
          },
          elevation.level3,
        ]}
      >
        <AppIcon name="bolt" size={28} color={colors.onTertiary} />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.tertiaryContainer,
          borderColor: colors.tertiary,
          borderRadius: radii.lg,
          opacity: pressed ? 0.9 : 1,
        },
        elevation.level1,
      ]}
    >
      <View style={styles.cardIcon}>
        <AppIcon name="bolt" size={32} color={colors.tertiary} />
      </View>

      <View style={styles.cardContent}>
        <Text
          style={[
            getTextStyle('title-md', fontsLoaded),
            { color: colors.onTertiaryContainer, fontWeight: '600' },
          ]}
        >
          Go Live
        </Text>
        <Text
          style={[
            getTextStyle('body-sm', fontsLoaded),
            { color: colors.onTertiaryContainer, marginTop: 4 },
          ]}
        >
          Let nearby members know you're free for spontaneous meetups
        </Text>
      </View>

      <AppIcon name="chevron_right" size={24} color={colors.tertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    bottom: 24,
    right: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16,
    borderWidth: 2,
  },
  cardIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
});
