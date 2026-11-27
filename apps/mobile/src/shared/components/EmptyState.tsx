import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { IllustrationKey } from '../assets/illustrations';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';
import { Button } from './Button';
import { EditorialIllustration } from './EditorialIllustration';

export interface EmptyStateProps {
  title: string;
  message: string;
  illustration?: IllustrationKey;
  iconName?: AppIconName;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  carded?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Helpful recovery state for zero-result searches, empty tabs, and offline fallback (UI_UX_BRIEF §11.4).
 */
export function EmptyState({
  title,
  message,
  illustration,
  iconName = 'explore',
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  carded = true,
  style,
  testID,
}: EmptyStateProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <View
      style={[
        styles.container,
        carded && {
          borderRadius: radii.xl,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderWidth: 1,
        },
        style,
      ]}
      testID={testID}
    >
      {illustration ? (
        <EditorialIllustration
          name={illustration}
          width={160}
          height={120}
          borderRadius={radii.md}
        />
      ) : (
        <View
          style={[
            styles.iconCircle,
            {
              borderRadius: radii.full,
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <AppIcon name={iconName} size={30} color={colors.primary} />
        </View>
      )}

      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[
          getTextStyle('headline-md', fontsLoaded),
          styles.title,
          { color: colors.onSurface },
        ]}
      >
        {title}
      </Text>

      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[
          getTextStyle('body-md', fontsLoaded),
          styles.message,
          { color: colors.onSurfaceVariant },
        ]}
      >
        {message}
      </Text>

      {primaryActionLabel && onPrimaryAction ? (
        <View style={styles.actions}>
          <Button label={primaryActionLabel} onPress={onPrimaryAction} variant="primary" />
          {secondaryActionLabel && onSecondaryAction ? (
            <Button label={secondaryActionLabel} onPress={onSecondaryAction} variant="secondary" />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
  },
  actions: {
    marginTop: 8,
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
});
