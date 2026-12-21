import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IllustrationKey } from '../assets/illustrations';
import { getTextStyle, useTheme } from '../theme';
import { EditorialIllustration } from './EditorialIllustration';
import { IconButton } from './IconButton';

export interface TopAppHeaderStickyProps {
  variant: 'stickyBar';
  title: string;
  onBackPress?: () => void;
  backAccessibilityLabel?: string;
  rightSlot?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface TopAppHeaderWizardProps {
  variant: 'wizardStepBar';
  title: string;
  step: number;
  totalSteps: number;
  onBackPress?: () => void;
  onClosePress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface TopAppHeaderHeroProps {
  variant: 'illustratedHero';
  illustration: IllustrationKey;
  heroHeight?: number;
  topLeftSlot?: ReactNode;
  topRightSlot?: ReactNode;
  bottomContent?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export type TopAppHeaderProps =
  TopAppHeaderStickyProps | TopAppHeaderWizardProps | TopAppHeaderHeroProps;

/**
 * Canonical header variants (UI_UX_BRIEF §11.1): StickyBar, WizardStepBar, and IllustratedHero.
 */
export function TopAppHeader(props: TopAppHeaderProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();

  if (props.variant === 'illustratedHero') {
    const heroHeight = props.heroHeight ?? 232;
    return (
      <View
        style={[
          styles.heroRoot,
          { height: heroHeight, backgroundColor: colors.secondary },
          props.style,
        ]}
        testID={props.testID ?? 'top-header-hero'}
      >
        <EditorialIllustration
          name={props.illustration}
          height={heroHeight}
          borderRadius={0}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimHero }]} />
        <View style={[styles.heroControls, { paddingTop: insets.top + 12 }]}>
          <View style={styles.heroLeftSlot}>{props.topLeftSlot}</View>
          <View style={styles.slotGroup}>{props.topRightSlot}</View>
        </View>
        {props.bottomContent ? <View style={styles.heroBottom}>{props.bottomContent}</View> : null}
      </View>
    );
  }

  if (props.variant === 'wizardStepBar') {
    const clampedRatio = Math.min(1, Math.max(0, props.step / Math.max(1, props.totalSteps)));
    return (
      <View
        style={[
          styles.stickyContainer,
          {
            paddingTop: insets.top + 10,
            backgroundColor: colors.surfaceContainerLowest,
            borderBottomColor: colors.outlineVariant,
          },
          props.style,
        ]}
        testID={props.testID ?? 'top-header-wizard'}
      >
        <View style={styles.barRow}>
          {props.onBackPress ? (
            <IconButton
              iconName="arrow_back"
              accessibilityLabel="Back"
              surface="neutral"
              onPress={props.onBackPress}
            />
          ) : (
            <View style={styles.spacer36} />
          )}
          <View style={styles.wizardCenter}>
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.25}
              style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}
            >
              {props.title}
            </Text>
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.2}
              style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {`Step ${props.step} of ${props.totalSteps}`}
            </Text>
          </View>
          {props.onClosePress ? (
            <IconButton
              iconName="close"
              accessibilityLabel="Close wizard"
              surface="neutral"
              onPress={props.onClosePress}
            />
          ) : (
            <View style={styles.spacer36} />
          )}
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: props.totalSteps, now: props.step }}
          style={[
            styles.progressTrack,
            { backgroundColor: colors.surfaceContainer, borderRadius: radii.full },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: `${clampedRatio * 100}%`,
                backgroundColor: colors.primaryContainer,
                borderRadius: radii.full,
              },
            ]}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.stickyContainer,
        {
          paddingTop: insets.top + 10,
          backgroundColor: colors.surfaceContainerLowest,
          borderBottomColor: colors.outlineVariant,
        },
        props.style,
      ]}
      testID={props.testID ?? 'top-header-sticky'}
    >
      <View style={styles.barRow}>
        {props.onBackPress ? (
          <IconButton
            iconName="arrow_back"
            accessibilityLabel={props.backAccessibilityLabel ?? 'Back'}
            surface="neutral"
            onPress={props.onBackPress}
          />
        ) : null}
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          accessibilityRole="header"
          style={[
            getTextStyle('headline-sm', fontsLoaded),
            styles.stickyTitle,
            { color: colors.onSurface },
          ]}
        >
          {props.title}
        </Text>
        {props.rightSlot ? <View style={styles.slotGroup}>{props.rightSlot}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  barRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stickyTitle: {
    flex: 1,
    flexShrink: 1,
  },
  slotGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  spacer36: {
    width: 36,
  },
  wizardCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  progressTrack: {
    height: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  heroRoot: {
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  heroControls: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLeftSlot: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroBottom: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
});
