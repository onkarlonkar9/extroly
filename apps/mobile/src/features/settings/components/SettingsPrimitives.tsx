import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function SettingsGroup({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <View style={styles.groupWrap}>
      {label ? (
        <Text
          style={[
            getTextStyle('label-md', fontsLoaded),
            styles.sectionLabel,
            { color: colors.onSurfaceVariant },
          ]}
        >
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.group,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderColor: colors.outlineVariant,
            borderRadius: radii.xl,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export function SettingsActionRow({
  icon,
  title,
  subtitle,
  onPress,
  destructive = false,
  trailing,
  testID,
}: {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  destructive?: boolean;
  trailing?: ReactNode;
  testID?: string;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const titleColor = destructive ? colors.error : colors.onSurface;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceContainerLow : colors.surfaceContainerLowest },
      ]}
      testID={testID}
    >
      <View
        style={[
          styles.iconWell,
          { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
        ]}
      >
        <AppIcon name={icon} size={20} color={destructive ? colors.error : colors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={[getTextStyle('title-sm', fontsLoaded), { color: titleColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ?? <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />}
    </Pressable>
  );
}

export function SettingsSwitchRow({
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
  testID,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.rowCopy}>
        <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Switch
        accessible
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityHint={subtitle}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.outlineVariant, true: colors.primary }}
        thumbColor={colors.surfaceContainerLowest}
        testID={testID}
      />
    </View>
  );
}

export function SettingsInfoCard({
  icon,
  title,
  message,
}: {
  icon: AppIconName;
  title: string;
  message: string;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <View
      style={[
        styles.infoCard,
        { backgroundColor: colors.secondaryContainer, borderRadius: radii.xl },
      ]}
    >
      <AppIcon name={icon} size={22} color={colors.onSecondaryContainer} />
      <View style={styles.rowCopy}>
        <Text
          style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}
        >
          {title}
        </Text>
        <Text
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}
        >
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  groupWrap: { gap: 8 },
  sectionLabel: { marginHorizontal: 4, letterSpacing: 0.4 },
  group: { borderWidth: 1, overflow: 'hidden' },
  row: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWell: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  infoCard: { padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
});
