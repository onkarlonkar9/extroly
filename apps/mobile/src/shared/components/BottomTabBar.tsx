import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getTextStyle, TABULAR_NUMS_STYLE, useTheme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

export type CanonicalTabKey = 'index' | 'explore' | 'create-trigger' | 'groups' | 'profile';

interface CanonicalTabMeta {
  key: CanonicalTabKey;
  label: string;
  accessibilityLabel: string;
  icon: AppIconName;
  inactiveIcon?: AppIconName;
}

/** Canonical Stitch 5-tab bar: Home | Explore | Create (+) | Groups | Profile. */
export const CANONICAL_TABS: readonly CanonicalTabMeta[] = [
  { key: 'index', label: 'Home', accessibilityLabel: 'Home tab', icon: 'home' },
  { key: 'explore', label: 'Explore', accessibilityLabel: 'Explore tab', icon: 'explore' },
  { key: 'create-trigger', label: 'Create', accessibilityLabel: 'Create plan', icon: 'add' },
  { key: 'groups', label: 'Groups', accessibilityLabel: 'Groups tab', icon: 'groups' },
  {
    key: 'profile',
    label: 'Profile',
    accessibilityLabel: 'Profile tab',
    icon: 'person',
    inactiveIcon: 'person_outline',
  },
] as const;

export interface BottomTabBarProps {
  activeTab: CanonicalTabKey;
  onSelectTab: (key: CanonicalTabKey) => void;
  groupsBadgeCount?: number;
  testID?: string;
}

/**
 * Pure solid opaque 5-tab Stitch bottom navigation bar with protruding `-16dp` Create (`+`) FAB.
 */
export function BottomTabBar({
  activeTab,
  onSelectTab,
  groupsBadgeCount = 0,
  testID = 'bottom-tab-bar',
}: BottomTabBarProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii, spacing } = useTheme();
  const bottomPad = Math.max(insets.bottom, 8);
  const badgeText =
    groupsBadgeCount > 99 ? '99+' : groupsBadgeCount > 0 ? String(groupsBadgeCount) : null;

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
              testID={`tab-${tab.key}`}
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
                    maxFontSizeMultiplier={1.35}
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
        const iconName = isActive ? tab.icon : (tab.inactiveIcon ?? tab.icon);

        return (
          <Pressable
            key={tab.key}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={tab.accessibilityLabel}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectTab(tab.key)}
            style={styles.tabCell}
            testID={`tab-${tab.key}`}
          >
            <View style={styles.iconWrapper}>
              <AppIcon name={iconName} size={22} filled={isActive} color={iconColor} />
              {tab.key === 'groups' && badgeText ? (
                <View
                  style={[
                    styles.badgePill,
                    {
                      borderRadius: radii.full,
                      backgroundColor: colors.primaryContainer,
                      borderColor: colors.surfaceContainerLowest,
                    },
                  ]}
                  testID="groups-unread-badge"
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      TABULAR_NUMS_STYLE,
                      styles.badgeText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    {badgeText}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.35}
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
    fontSize: 9,
    lineHeight: 11,
  },
});
