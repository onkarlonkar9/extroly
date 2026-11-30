import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { getTextStyle, TABULAR_NUMS_STYLE, useTheme } from '../theme';
import { AppIcon } from './AppIcon';
import { IconButton } from './IconButton';

export interface TextInputFieldProps {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  errorMessage?: string | null;
  warningMessage?: string | null;
  helperText?: string;
  multiline?: boolean;
  maxLength?: number;
  showCharCount?: boolean;
  secureTextEntry?: boolean;
  editable?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  onBlur?: () => void;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  accessibilityHint?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Accessible form input supporting focus transition, password visibility toggle,
 * inline error (#BA1A1A), warning (#9A5000), and Space Mono char counter (UI_UX_BRIEF §11.3).
 */
export function TextInputField({
  label,
  value,
  onChangeText,
  placeholder,
  errorMessage,
  warningMessage,
  helperText,
  multiline = false,
  maxLength,
  showCharCount = false,
  secureTextEntry = false,
  editable = true,
  keyboardType,
  autoCapitalize = 'sentences',
  autoCorrect = true,
  returnKeyType,
  onSubmitEditing,
  onBlur,
  autoComplete,
  textContentType,
  accessibilityHint,
  accessibilityLabel,
  style,
  testID,
}: TextInputFieldProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const hasError = Boolean(errorMessage && errorMessage.trim().length > 0);
  const hasWarning = !hasError && Boolean(warningMessage && warningMessage.trim().length > 0);

  const borderColor = !editable
    ? colors.disabledOutline
    : hasError
      ? colors.error
      : hasWarning
        ? colors.warning
        : focused
          ? colors.primary
          : colors.outlineVariant;

  const backgroundColor = !editable
    ? colors.disabledContainer
    : focused
      ? colors.surfaceContainerLowest
      : colors.surfaceContainerLow;

  return (
    <View style={[styles.root, style]}>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
      >
        {label}
      </Text>

      <View
        style={[
          styles.inputBox,
          multiline && styles.multilineBox,
          {
            borderRadius: radii.lg,
            backgroundColor,
            borderColor,
            borderWidth: focused || hasError || hasWarning ? 2 : 1,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.onSurfaceVariant}
          multiline={multiline}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry && !passwordVisible}
          editable={editable}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled: !editable }}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.input,
            multiline && styles.multilineInput,
            { color: editable ? colors.onSurface : colors.onDisabled },
          ]}
          testID={testID}
        />

        {secureTextEntry ? (
          <IconButton
            iconName={passwordVisible ? 'visibility_off' : 'visibility'}
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            size="compact"
            surface="neutral"
            onPress={() => setPasswordVisible((prev) => !prev)}
            testID={testID ? `${testID}-toggle-visibility` : 'toggle-password-visibility'}
          />
        ) : null}
      </View>

      {hasError ? (
        <View
          accessibilityLiveRegion="assertive"
          accessibilityRole="alert"
          style={styles.feedbackRow}
        >
          <AppIcon name="error" size={15} filled color={colors.error} />
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.35}
            style={[
              getTextStyle('label-sm', fontsLoaded),
              styles.feedbackText,
              { color: colors.error },
            ]}
          >
            {errorMessage}
          </Text>
        </View>
      ) : null}

      {hasWarning ? (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.warningBanner,
            { backgroundColor: colors.warningContainer, borderRadius: radii.sm },
          ]}
        >
          <AppIcon name="warning" size={15} filled color={colors.onWarningContainer} />
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.35}
            style={[
              getTextStyle('label-sm', fontsLoaded),
              styles.feedbackText,
              { color: colors.onWarningContainer },
            ]}
          >
            {warningMessage}
          </Text>
        </View>
      ) : null}

      {helperText || (showCharCount && typeof maxLength === 'number') ? (
        <View style={styles.footerRow}>
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.3}
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.helperText,
              { color: colors.onSurfaceVariant },
            ]}
          >
            {helperText ?? ''}
          </Text>
          {showCharCount && typeof maxLength === 'number' ? (
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.2}
              style={[
                getTextStyle('mono-sm', fontsLoaded),
                TABULAR_NUMS_STYLE,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {`${value.length}/${maxLength}`}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  inputBox: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  multilineBox: {
    minHeight: 104,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    padding: 0,
    margin: 0,
  },
  multilineInput: {
    minHeight: 80,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  feedbackText: {
    flex: 1,
    flexShrink: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  helperText: {
    flex: 1,
    flexShrink: 1,
  },
});
