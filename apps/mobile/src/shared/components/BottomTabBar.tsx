import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { AppIcon, type AppIconName } from './AppIcon';

export type CanonicalTabKey = 'index' | 'explore' | 'create-trigger' | 'communities' | 'profile';

interface CanonicalTabMeta {
  key: CanonicalTabKey;
  label: string;
  accessibilityLabel: string;
  icon: AppIconName;
  inactiveIcon?: AppIconName;
}

/** Canonical 5-tab bar: Home | Explore | Create (+) | Community | Profile. */
export const CANONICAL_TABS: readonly CanonicalTabMeta[] = [
  { key: 'index', label: 'Home', accessibilityLabel: 'Home tab', icon: 'home' },
  { key: 'explore', label: 'Explore', accessibilityLabel: 'Explore tab', icon: 'explore' },
  { key: 'create-trigger', label: 'Create', accessibilityLabel: 'Create plan', icon: 'add' },
  { key: 'communities', label: 'Community', accessibilityLabel: 'Community tab', icon: 'groups' },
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
  testID?: string;
}

const NAVY = '#0F172A';
const SLATE = '#64748B';
const ROYAL = '#1D4ED8';
const HIGHLIGHT = '#DBEAFE';

const SLOT_COUNT = CANONICAL_TABS.length;
const PILL_TOP = 5;
const PILL_HEIGHT = 54;
const PILL_SIDE_PADDING = 8;
const CREATE_TOP = -14;

/**
 * Floating 5-tab bottom navigation with a sliding highlight pill that wraps the
 * active icon + label, a raised Create FAB whose plus rotates into a close icon,
 * 44px+ touch targets, safe-area handling and reduced-motion support.
 */
export function BottomTabBar({
  activeTab,
  onSelectTab,
  testID = 'bottom-tab-bar',
}: BottomTabBarProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [isCreating, setIsCreating] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);

  const pillX = useRef(new Animated.Value(0)).current;
  const createProgress = useRef(new Animated.Value(0)).current;
  const iconScales = useRef(
    CANONICAL_TABS.map(() => new Animated.Value(1)),
  ).current;

  const activeIndex =
    activeTab === 'create-trigger'
      ? 2
      : Math.max(0, CANONICAL_TABS.findIndex((t) => t.key === activeTab));
  const slotWidth = rowWidth / SLOT_COUNT;
  const pillWidth = Math.max(0, slotWidth - PILL_SIDE_PADDING * 2);

  useEffect(() => {
    if (!slotWidth) return;
    const target =
      activeTab === 'create-trigger'
        ? 2
        : Math.max(0, CANONICAL_TABS.findIndex((t) => t.key === activeTab));
    if (reducedMotion) {
      pillX.setValue(PILL_SIDE_PADDING + target * slotWidth);
      return;
    }
    pillX.stopAnimation();
    Animated.spring(pillX, {
      toValue: PILL_SIDE_PADDING + target * slotWidth,
      tension: 240,
      friction: 16,
      useNativeDriver: false,
    }).start();
  }, [activeIndex, pillX, reducedMotion, slotWidth]);

  useEffect(() => {
    iconScales.forEach((value, index) => {
      const target = index === activeIndex ? 1.12 : 1;
      if (reducedMotion) {
        value.setValue(target);
        return;
      }
      Animated.spring(value, {
        toValue: target,
        stiffness: 220,
        damping: 22,
        useNativeDriver: true,
      }).start();
    });
  }, [activeIndex, iconScales, reducedMotion]);

  useEffect(() => {
    const target = isCreating ? 1 : 0;
    if (reducedMotion) {
      createProgress.setValue(target);
      return;
    }
    Animated.timing(createProgress, {
      toValue: target,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [createProgress, isCreating, reducedMotion]);

  const rotate = createProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });
  const plusOpacity = createProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const closeOpacity = createProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const handleCreatePress = (): void => {
    if (isCreating) {
      setIsCreating(false);
      return;
    }
    setIsCreating(true);
    onSelectTab('create-trigger');
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(15, 23, 42, 0.06)',
          shadowColor: NAVY,
          shadowOpacity: 0.1,
          paddingBottom: insets.bottom,
        },
      ]}
      testID={testID}
    >
      <View
        style={[styles.row, { position: 'relative' }]}
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            {
              top: PILL_TOP,
              height: PILL_HEIGHT,
              backgroundColor: HIGHLIGHT,
              width: pillWidth,
              transform: [{ translateX: pillX }],
            },
          ]}
        />
        {CANONICAL_TABS.map((tab, index) => {
          if (tab.key === 'create-trigger') {
            return (
              <View key={tab.key} style={styles.createCell} testID={`tab-${tab.key}`}>
                <Pressable
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={isCreating ? 'Close create' : tab.accessibilityLabel}
                  accessibilityHint="Opens the activity creation flow"
                  onPress={handleCreatePress}
                  style={styles.createHit}
                >
                  <Animated.View style={[styles.createFab, styles.createFabShadow]}>
                    <Animated.View
                      style={[
                        styles.fabCentered,
                        { opacity: plusOpacity, transform: [{ rotate }] },
                      ]}
                    >
                      <AppIcon name="add" size={26} color="#FFFFFF" />
                    </Animated.View>
                    <Animated.View style={[styles.fabCentered, { opacity: closeOpacity }]}>
                      <AppIcon name="close" size={24} color="#FFFFFF" />
                    </Animated.View>
                  </Animated.View>
                </Pressable>
                <Text
                  allowFontScaling
                  maxFontSizeMultiplier={1.35}
                  numberOfLines={1}
                  style={[
                    styles.label,
                    styles.createLabel,
                    { color: ROYAL, fontFamily: 'Inter_600SemiBold' },
                  ]}
                >
                  {tab.label}
                </Text>
              </View>
            );
          }

          const isActive = activeTab === tab.key;
          const iconColor = isActive ? ROYAL : SLATE;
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
              <Animated.View style={[styles.iconWrapper, { transform: [{ scale: iconScales[index] }] }]}>
                <AppIcon name={iconName} size={22} color={iconColor} />
              </Animated.View>
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.35}
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: iconColor,
                    fontFamily: isActive ? 'Inter_600SemiBold' : 'Inter_500Medium',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 24,
    elevation: 8,
  },
  row: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pill: {
    position: 'absolute',
    borderRadius: 16,
  },
  iconWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCell: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
  },
  createCell: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  createHit: {
    position: 'absolute',
    top: CREATE_TOP,
    left: '50%',
    marginLeft: -26,
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: ROYAL,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  createFabShadow: {
    shadowColor: ROYAL,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
    elevation: 8,
  },
  fabCentered: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    marginTop: 2,
    textAlign: 'center',
  },
  createLabel: {
    position: 'absolute',
    top: 38,
    left: 0,
    right: 0,
  },
});