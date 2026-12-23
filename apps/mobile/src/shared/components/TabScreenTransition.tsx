import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { useFocusEffect } from 'expo-router';

interface TabScreenTransitionProps {
  children: React.ReactNode;
}

/**
 * Fades content up when a tab screen gains focus, honouring reduced-motion settings.
 */
export function TabScreenTransition({ children }: TabScreenTransitionProps): React.JSX.Element {
  const progress = useRef(new Animated.Value(0)).current;
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let active = true;
    const sync = () => {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((value) => {
          if (active) setReducedMotion(value);
        })
        .catch(() => undefined);
    };
    sync();
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', sync);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (reducedMotion) {
        progress.setValue(1);
        return;
      }
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, [progress, reducedMotion]),
  );

  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [14, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}