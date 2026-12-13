import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useKeyboardAndSafeArea } from '../hooks/useKeyboardAndSafeArea';
import { useTheme } from '../theme';

export interface PlaceholderAction {
  label: string;
  href: Href;
}

export interface PlaceholderShellProps {
  screenId: string;
  title: string;
  subtitle: string;
  hasBottomTabs?: boolean;
  showBack?: boolean;
  actions?: PlaceholderAction[];
}

/**
 * Minimal safe-area-aware placeholder scaffold used strictly during TASK-003 navigation wiring.
 * Replaced screen-by-screen after TASK-004 (Design Tokens) and TASK-005 (Core Components).
 */
export function PlaceholderShell({
  screenId,
  title,
  subtitle,
  hasBottomTabs = false,
  showBack = false,
  actions = [],
}: PlaceholderShellProps): React.JSX.Element {
  const router = useRouter();
  const { colors } = useTheme();
  const { topHeaderPaddingTop, tabScrollPaddingBottom, stickyFooterPaddingBottom } =
    useKeyboardAndSafeArea();

  return (
    <ScrollView
      style={[styles.canvas, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: topHeaderPaddingTop,
          paddingBottom: hasBottomTabs ? tabScrollPaddingBottom : stickyFooterPaddingBottom + 24,
        },
      ]}
      testID={`screen-${screenId}`}
    >
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => router.back()}
          style={[
            styles.backButton,
            { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.outlineVariant },
          ]}
        >
          <Text style={[styles.backLabel, { color: colors.primary }]}>Back</Text>
        </Pressable>
      ) : null}

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.outlineVariant },
        ]}
      >
        <Text style={[styles.screenId, { color: colors.secondary }]}>{screenId}</Text>
        <Text style={[styles.title, { color: colors.onSurface }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>{subtitle}</Text>
      </View>

      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={() => router.push(action.href)}
          style={[styles.actionButton, { backgroundColor: colors.primaryContainer }]}
        >
          <Text style={[styles.actionLabel, { color: colors.onPrimary }]}>{action.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  backLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  screenId: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
