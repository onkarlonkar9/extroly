import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getTextStyle, TABULAR_NUMS_STYLE, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export type CanonicalTabKey = 'index' | 'explore' | 'create-trigger' | 'inbox' | 'profile';

interface CanonicalTabMeta {
  key: CanonicalTabKey;
  label: string;
  accessibilityLabel: string;
  icon: AppIconName;
}

/** Canonical 5-tab bar specification (APP_FLOW §2.1 & UI_UX_BRIEF §11.1). */
export const CANONICAL_TABS: readonly CanonicalTabMeta[] = [
  { key: 'index', label: 'Home', accessibilityLabel: 'Home tab', icon: 'home' },
  { key: 'explore', label: 'Explore', accessibilityLabel: 'Explore tab', icon: 'explore' },
  { key: 'create-trigger', label: 'Create', accessibilityLabel: 'Create plan', icon: 'add' },
  { key: 'inbox', label: 'Inbox', accessibilityLabel: 'Inbox tab', icon: 'chat_bubble' },
  { key: 'profile', label: 'Profile', accessibilityLabel: 'Profile tab', icon: 'person' },
] as const;

export interface BottomTabBarProps {
  activeTab: CanonicalTabKey;
  onSelectTab: (key: CanonicalTabKey) => void;
  inboxUnreadCount?: number;
  testID?: string;
}

/**
 * Pure solid opaque 5-tab bottom navigation bar with protruding `-16dp` Create (`+`) FAB
 * and zero frosted-glass blur (UI_UX_BRIEF §11.1).
 */
export function BottomTabBar({
  activeTab,
  onSelectTab,
  inboxUnreadCount = 0,
  testID = 'bottom-tab-bar',
}: BottomTabBarProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii, spacing } = useTheme();
  const bottomPad = Math.max(insets.bottom, 8);
  const unreadBadge =
    inboxUnreadCount > 99 ? '99+' : inboxUnreadCount > 0 ? String(inboxUnreadCount) : null;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surfaceContainerLowest,
          borderTopColor: colors.outlineVariant,
          height: spacing.tabBarHeight + bottomPad,
          paddingBottom: bottomPad,
        },
      ]}
      testID={testID}
    >
      {CANONICAL_TABS.map((tab) => {
        if (tab.key === 'create-trigger') {
          return (
            <Pressable
              key={tab.key}
              accessible
              accessibilityRole="button"
              accessibilityLabel={tab.accessibilityLabel}
              onPress={() => onSelectTab('create-trigger')}
              style={styles.tabCell}
            >
              {({ pressed }) => (
                <>
                  <View
                    style={[
                      styles.createFab,
                      {
                        borderRadius: radii.full,
                        backgroundColor: pressed ? colors.primary : colors.primaryContainer,
                        borderColor: colors.surfaceContainerLowest,
                      },
                    ]}
                  >
                    <AppIcon name="add" size={24} color={colors.onPrimary} />
                  </View>
                  <Text
                    allowFontScaling
                    maxFontSizeMultiplier={1.15}
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </>
              )}
            </Pressable>
          );
        }

        const isActive = activeTab === tab.key;
        const iconColor = isActive ? colors.primaryContainer : colors.onSurfaceVariant;

        return (
          <Pressable
            key={tab.key}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={tab.accessibilityLabel}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectTab(tab.key)}
            style={styles.tabCell}
          >
            <View style={styles.iconWrapper}>
              <AppIcon name={tab.icon} size={22} filled={isActive} color={iconColor} />
              {tab.key === 'inbox' && unreadBadge ? (
                <View
                  style={[
                    styles.badgePill,
                    {
                      borderRadius: radii.full,
                      backgroundColor: colors.error,
                      borderColor: colors.surfaceContainerLowest,
                    },
                  ]}
                  testID="inbox-unread-badge"
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      TABULAR_NUMS_STYLE,
                      styles.badgeText,
                      { color: colors.onError },
                    ]}
                  >
                    {unreadBadge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.15}
              style={[
                getTextStyle('label-sm', fontsLoaded),
                {
                  color: iconColor,
                  fontFamily: isActive ? 'InstrumentSans_600SemiBold' : undefined,
                },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: 8,
  },
  tabCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createFab: {
    width: 48,
    height: 48,
    marginTop: -16,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 18,
    height: 16,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
});
