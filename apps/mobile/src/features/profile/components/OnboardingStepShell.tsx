import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, TopAppHeader } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface OnboardingStepShellProps {
  step: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  children: ReactNode;
  continueLabel: string;
  onContinue: () => void | Promise<void>;
  canContinue?: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  onBack?: () => void;
  secondaryAction?: { label: string; onPress: () => void };
  testID?: string;
}

export function OnboardingStepShell({
  step,
  title,
  subtitle,
  children,
  continueLabel,
  onContinue,
  canContinue = true,
  loading = false,
  errorMessage,
  onBack,
  secondaryAction,
  testID = `onboarding-step-${step}`,
}: OnboardingStepShellProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded } = useTheme();

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID={testID}
    >
      <TopAppHeader
        variant="wizardStepBar"
        title={title}
        step={step}
        totalSteps={4}
        onBackPress={onBack}
        testID={`${testID}-header`}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View style={styles.intro}>
          <Text
            accessibilityRole="header"
            allowFontScaling
            style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
          >
            {subtitle}
          </Text>
        </View>
        {errorMessage ? (
          <View
            accessibilityLiveRegion="assertive"
            accessibilityRole="alert"
            style={[styles.errorBox, { backgroundColor: colors.errorContainer }]}
          >
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}
            >
              {errorMessage}
            </Text>
          </View>
        ) : null}
        {children}
      </ScrollView>
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderTopColor: colors.outlineVariant,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <Button
          label={continueLabel}
          onPress={() => {
            void onContinue();
          }}
          disabled={!canContinue}
          loading={loading}
          fullWidth
          iconName="arrow_forward"
          testID={`onboarding-step-${step}-continue`}
        />
        {secondaryAction ? (
          <Button
            label={secondaryAction.label}
            variant="tertiary"
            compact
            onPress={secondaryAction.onPress}
            fullWidth
          />
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, gap: 20, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 28 },
  intro: { gap: 6 },
  errorBox: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  footer: {
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
