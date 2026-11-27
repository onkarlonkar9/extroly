import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useKeyboardAndSafeArea } from '../hooks/useKeyboardAndSafeArea';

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
  const { topHeaderPaddingTop, tabScrollPaddingBottom, stickyFooterPaddingBottom } =
    useKeyboardAndSafeArea();

  return (
    <ScrollView
      style={styles.canvas}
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
          style={styles.backButton}
        >
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.screenId}>{screenId}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={() => router.push(action.href)}
          style={styles.actionButton}
        >
          <Text style={styles.actionLabel}>{action.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    backgroundColor: '#F6FAFE',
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C4C5D7',
  },
  backLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0037B0',
  },
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C4C5D7',
    gap: 6,
  },
  screenId: {
    fontSize: 12,
    fontWeight: '600',
    color: '#00677F',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#171C1F',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#434655',
  },
  actionButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D4ED8',
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
