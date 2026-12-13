import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { IconButton } from './IconButton';

export interface SearchBarProps {
  value: string;
  onChangeText?: (text: string) => void;
  onDebouncedChange?: (text: string) => void;
  debounceMs?: number;
  onSubmit?: (text: string) => void;
  onFocus?: () => void;
  onPressLaunch?: () => void;
  placeholder?: string;
  accessibilityLabel?: string;
  editable?: boolean;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Full-pill search bar supporting optional debounced live filtering and Home tap-to-Explore mode.
 */
export function SearchBar({
  value,
  onChangeText,
  onDebouncedChange,
  debounceMs = 300,
  onSubmit,
  onFocus,
  onPressLaunch,
  placeholder = 'Search plans, cafes, Baner...',
  accessibilityLabel = 'Search plans or communities in Pune',
  editable = true,
  autoFocus = false,
  style,
  testID,
}: SearchBarProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [focused, setFocused] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    if (!onDebouncedChange) {
      return undefined;
    }
    if (firstRender.current) {
      firstRender.current = false;
      return undefined;
    }

    const timer = setTimeout(() => {
      onDebouncedChange(value);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [value, debounceMs, onDebouncedChange]);

  if (!editable && onPressLaunch) {
    return (
      <Pressable
        accessible
        accessibilityRole="search"
        accessibilityLabel={accessibilityLabel}
        onPress={onPressLaunch}
        style={[
          styles.container,
          {
            borderRadius: radii.full,
            backgroundColor: colors.surfaceContainerLow,
            borderColor: colors.outlineVariant,
          },
          style,
        ]}
        testID={testID}
      >
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.launchPlaceholder,
            { color: colors.onSurfaceVariant },
          ]}
        >
          {placeholder}
        </Text>
        <IconButton
          iconName="search"
          accessibilityLabel="Open Explore search"
          surface="primary"
          size="standard"
          onPress={onPressLaunch}
        />
      </Pressable>
    );
  }

  return (
    <View
      accessibilityRole="search"
      style={[
        styles.container,
        {
          borderRadius: radii.full,
          backgroundColor: focused ? colors.surfaceContainerLowest : colors.surfaceContainerLow,
          borderColor: focused ? colors.primary : colors.outlineVariant,
          borderWidth: focused ? 2 : 1,
        },
        style,
      ]}
    >
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        accessibilityLabel={accessibilityLabel}
        autoFocus={autoFocus}
        returnKeyType="search"
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => setFocused(false)}
        onSubmitEditing={() => onSubmit?.(value)}
        style={[getTextStyle('body-md', fontsLoaded), styles.input, { color: colors.onSurface }]}
        testID={testID}
      />

      {value.length > 0 && onChangeText ? (
        <IconButton
          iconName="close"
          accessibilityLabel="Clear search"
          surface="neutral"
          size="compact"
          onPress={() => onChangeText('')}
          testID={testID ? `${testID}-clear` : 'searchbar-clear'}
        />
      ) : null}

      <IconButton
        iconName="search"
        accessibilityLabel="Submit search"
        surface="primary"
        size="standard"
        onPress={() => onSubmit?.(value)}
        testID={testID ? `${testID}-submit` : 'searchbar-submit'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 5,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    flex: 1,
    padding: 0,
    margin: 0,
  },
  launchPlaceholder: {
    flex: 1,
  },
});
