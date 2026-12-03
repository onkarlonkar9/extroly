import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function ActivityWizardFrame({
  step,
  title,
  children,
  onBack,
  onClose,
  onContinue,
  continueLabel,
  continueDisabled = false,
  loading = false,
  testID,
}: {
  step: 1 | 2 | 3;
  title: string;
  children: ReactNode;
  onBack?: () => void;
  onClose?: () => void;
  onContinue: () => void;
  continueLabel: string;
  continueDisabled?: boolean;
  loading?: boolean;
  testID?: string;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii, spacing } = useTheme();
  const progress = step === 1 ? 33 : step === 2 ? 66 : 90;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID={testID}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) }]}>
        <IconButton
          iconName={onBack ? 'arrow_back' : 'close'}
          accessibilityLabel={onBack ? 'Go back one step' : 'Close activity creation'}
          onPress={onBack ?? onClose}
          surface="neutral"
        />
        <View style={styles.headerText}>
          <Text
            accessibilityRole="header"
            style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}
          >
            {title}
          </Text>
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Step {step} of 3
          </Text>
        </View>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primaryContainer }]}>
          {progress}%
        </Text>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: colors.surfaceVariant }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress}%`, backgroundColor: colors.primaryContainer },
          ]}
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: spacing.pageMargin, paddingBottom: 28 },
        ]}
      >
        {children}
      </ScrollView>
      <View
        style={[
          styles.footer,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingBottom: Math.max(insets.bottom, 12),
            backgroundColor: colors.surfaceContainerLowest,
            borderTopColor: colors.outlineVariant,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
          },
        ]}
      >
        <Button
          label={continueLabel}
          fullWidth
          disabled={continueDisabled}
          loading={loading}
          onPress={onContinue}
          iconName="arrow_forward"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerText: { flex: 1, gap: 2 },
  progressTrack: { height: 4, width: '100%' },
  progressFill: { height: '100%' },
  content: { flexGrow: 1, gap: 18, paddingTop: 18 },
  footer: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
