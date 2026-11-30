import React, { useRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputInstance,
} from 'react-native';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface OtpInputRowProps {
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  label?: string;
  testID?: string;
}

/** One accessible one-time-code field rendered as six separate visual cells. */
export function OtpInputRow({
  value,
  onChange,
  error = false,
  label = '6-digit verification code',
  testID = 'otp-input',
}: OtpInputRowProps): React.JSX.Element {
  const inputRef = useRef<TextInputInstance>(null);
  const { width } = useWindowDimensions();
  const { colors, fontsLoaded, radii } = useTheme();
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');
  const activeIndex = Math.min(value.length, 5);

  return (
    <View style={styles.root}>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(next) => onChange(next.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        accessibilityLabel={label}
        accessibilityHint="Enter or paste the six digit code sent to your email"
        selectionColor={colors.primary}
        style={styles.hiddenInput}
        testID={`${testID}-field`}
      />
      <View pointerEvents="none" style={[styles.cells, { gap: width < 360 ? 0 : 6 }]}>
        {digits.map((digit, index) => (
          <View
            key={index}
            style={[
              styles.cell,
              {
                borderRadius: radii.lg,
                backgroundColor: digit.trim()
                  ? colors.surfaceContainerLowest
                  : colors.surfaceContainerLow,
                borderColor: error
                  ? colors.error
                  : index === activeIndex
                    ? colors.primary
                    : colors.outlineVariant,
                borderWidth: index === activeIndex || error ? 2 : 1,
              },
            ]}
            testID={`${testID}-cell-${index + 1}`}
          >
            <Text
              style={[
                getTextStyle('headline-md', fontsLoaded),
                styles.digit,
                {
                  color: colors.onSurface,
                  fontFamily: fontsLoaded ? 'SpaceMono_700Bold' : undefined,
                },
              ]}
            >
              {digit.trim()}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  hiddenInput: {
    position: 'absolute',
    zIndex: 2,
    left: 0,
    right: 0,
    top: 0,
    height: 56,
    opacity: 0.02,
    color: 'transparent',
  },
  cells: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  cell: { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center' },
  digit: { textAlign: 'center' },
});
