import React, { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { IconButton, TopAppHeader } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { IllustrationKey } from '../../../shared/assets/illustrations';

interface AuthScreenShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onBack?: () => void;
  illustration?: IllustrationKey;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AuthScreenShell({
  title,
  subtitle,
  children,
  onBack,
  illustration = 'hero_communities',
  style,
  testID = 'auth-screen',
}: AuthScreenShellProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }, style]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        testID={`${testID}-scroll`}
      >
        <TopAppHeader
          variant="illustratedHero"
          illustration={illustration}
          heroHeight={210}
          topLeftSlot={
            onBack ? (
              <IconButton
                iconName="arrow_back"
                accessibilityLabel="Back"
                surface="neutral"
                onPress={onBack}
              />
            ) : undefined
          }
          bottomContent={
            <View style={styles.heroCopy}>
              <Text
                accessibilityRole="header"
                allowFontScaling
                maxFontSizeMultiplier={1.25}
                style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text
                  allowFontScaling
                  maxFontSizeMultiplier={1.35}
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onPrimary }]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
          }
          testID={`${testID}-hero`}
        />
        <View
          style={[styles.sheet, { backgroundColor: colors.surfaceContainerLowest }]}
          testID={`${testID}-content`}
        >
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthAlert({
  message,
  tone = 'error',
}: {
  message: string;
  tone?: 'error' | 'info';
}) {
  const { colors, fontsLoaded, radii } = useTheme();
  const backgroundColor = tone === 'error' ? colors.errorContainer : colors.secondaryContainer;
  const foregroundColor = tone === 'error' ? colors.onErrorContainer : colors.onSecondaryContainer;

  return (
    <View
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
      style={[styles.alert, { backgroundColor, borderRadius: radii.lg }]}
    >
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[getTextStyle('body-sm', fontsLoaded), { color: foregroundColor, flex: 1 }]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 24 },
  heroCopy: { gap: 4 },
  sheet: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 16,
  },
  alert: { paddingHorizontal: 14, paddingVertical: 11 },
});
