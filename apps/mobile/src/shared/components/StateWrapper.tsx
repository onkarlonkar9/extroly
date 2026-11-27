import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { EmptyState, type EmptyStateProps } from './EmptyState';
import { SkeletonLoader, type SkeletonLoaderProps } from './SkeletonLoader';

export interface StateWrapperProps {
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  hasData?: boolean;
  errorTitle?: string;
  errorMessage?: string;
  onRetry?: () => void;
  skeletonProps?: SkeletonLoaderProps;
  emptyStateProps?: EmptyStateProps;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Standardized query state wrapper handling loading skeletons, non-destructive Retry error cards,
 * and context-specific empty states (TRD §5.4).
 */
export function StateWrapper({
  isLoading,
  isError,
  isEmpty = false,
  hasData = false,
  errorTitle = "Couldn't load this right now",
  errorMessage = 'Check your connection and try again.',
  onRetry,
  skeletonProps,
  emptyStateProps,
  children,
  style,
}: StateWrapperProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  if (isLoading && !hasData) {
    return (
      <View style={style}>
        <SkeletonLoader {...skeletonProps} />
      </View>
    );
  }

  if (isError && !hasData) {
    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.errorCard,
          {
            borderRadius: radii.xl,
            backgroundColor: colors.errorContainer,
            borderColor: colors.outlineVariant,
          },
          style,
        ]}
        testID="state-wrapper-error"
      >
        <AppIcon name="error" size={24} filled color={colors.onErrorContainer} />
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[
            getTextStyle('title-md', fontsLoaded),
            styles.centerText,
            { color: colors.onErrorContainer },
          ]}
        >
          {errorTitle}
        </Text>
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[
            getTextStyle('body-sm', fontsLoaded),
            styles.centerText,
            { color: colors.onErrorContainer },
          ]}
        >
          {errorMessage}
        </Text>
        {onRetry ? <Button label="Retry" variant="secondary" compact onPress={onRetry} /> : null}
      </View>
    );
  }

  if (isEmpty && emptyStateProps) {
    return (
      <View style={style}>
        <EmptyState {...emptyStateProps} />
      </View>
    );
  }

  return (
    <View style={style}>
      {isError ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.inlineErrorBanner,
            {
              borderRadius: radii.lg,
              backgroundColor: colors.errorContainer,
            },
          ]}
          testID="state-wrapper-inline-error"
        >
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.25}
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.inlineErrorText,
              { color: colors.onErrorContainer },
            ]}
          >
            {errorMessage}
          </Text>
          {onRetry ? <Button label="Retry" variant="tertiary" compact onPress={onRetry} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  errorCard: {
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  centerText: {
    textAlign: 'center',
  },
  inlineErrorBanner: {
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineErrorText: {
    flex: 1,
    flexShrink: 1,
  },
});
