import React, { type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useKeyboardAndSafeArea } from '../../../shared/hooks/useKeyboardAndSafeArea';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { AppIcon, IconButton, TopAppHeader } from '../../../shared/components';

export function SafetyScreenFrame({
  title,
  children,
  rightSlot,
  contentStyle,
}: {
  title: string;
  children: ReactNode;
  rightSlot?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const router = useRouter();
  const { colors } = useTheme();
  const { tabScrollPaddingBottom } = useKeyboardAndSafeArea();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <TopAppHeader
        variant="stickyBar"
        title={title}
        onBackPress={() => router.back()}
        rightSlot={rightSlot}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabScrollPaddingBottom },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function SafetyCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const { colors, radii } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceContainerLowest,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SafetySectionTitle({ children }: { children: string }): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}
    >
      {children}
    </Text>
  );
}

export function SafetyLinkRow({
  title,
  subtitle,
  iconName,
  onPress,
}: {
  title: string;
  subtitle?: string;
  iconName: React.ComponentProps<typeof IconButton>['iconName'];
  onPress: () => void;
}): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.76 }]}
    >
      <View style={styles.rowIcon}>
        <AppIcon name={iconName} size={20} color={colors.primary} />
      </View>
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
      <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 16,
    gap: 16,
  },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 2 },
});
