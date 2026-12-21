import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export interface SegmentedTabItem<T extends string> {
  key: T;
  label: string;
  accessibilityLabel?: string;
  iconName?: AppIconName;
}

export interface SegmentedTabPillsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  selectedKey: T;
  onSelect: (key: T) => void;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Canonical pill switcher used on Inbox, My Activities, and List | Map view toggles.
 */
export function SegmentedTabPills<T extends string>({
  items,
  selectedKey,
  onSelect,
  fullWidth = true,
  style,
  testID,
}: SegmentedTabPillsProps<T>): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          borderRadius: radii.full,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
      testID={testID}
    >
      {items.map((item) => {
        const isSelected = item.key === selectedKey;
        return (
          <Pressable
            key={item.key}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => [
              styles.pill,
              items.length > 2 && styles.pillDense,
              fullWidth && styles.pillFlex,
              {
                borderRadius: radii.full,
                backgroundColor: isSelected
                  ? colors.primaryContainer
                  : pressed
                    ? colors.surfaceVariant
                    : 'transparent',
              },
            ]}
          >
            {item.iconName ? (
              <AppIcon
                name={item.iconName}
                size={15}
                filled={isSelected}
                color={isSelected ? colors.onPrimary : colors.onSurface}
              />
            ) : null}
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              style={[
                getTextStyle('label-md', fontsLoaded),
                styles.label,
                { color: isSelected ? colors.onPrimary : colors.onSurface },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  pill: {
    minHeight: 38,
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillDense: {
    paddingHorizontal: 8,
    gap: 4,
  },
  pillFlex: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
});
