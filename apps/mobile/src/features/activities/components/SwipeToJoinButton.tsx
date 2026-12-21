import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface SwipeToJoinButtonProps {
  label: string;
  confirmLabel?: string;
  iconName?: AppIconName;
  loading?: boolean;
  disabled?: boolean;
  onTrigger: () => void;
  accessibilityHint?: string;
  testID?: string;
}

const TRACK_HEIGHT = 54;
const TRACK_PADDING = 6;
const THUMB_SIZE = 42;
const COMPLETE_RATIO = 0.65;
const FLICK_VELOCITY_X = 450;

export function SwipeToJoinButton({
  label,
  confirmLabel = 'Release to join',
  iconName = 'double_arrow',
  loading = false,
  disabled = false,
  onTrigger,
  accessibilityHint = 'Swipe right across the button or tap to join this plan.',
  testID = 'swipe-to-join',
}: SwipeToJoinButtonProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const isDisabled = disabled || loading;
  const [swipingComplete, setSwipingComplete] = useState(false);

  const translateX = useSharedValue(0);
  const maxDragSv = useSharedValue(200);
  const disabledSv = useSharedValue(isDisabled);
  const triggeredSv = useSharedValue(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    disabledSv.value = isDisabled;
    if (!loading && !isDisabled) {
      triggeredSv.value = false;
      setSwipingComplete(false);
    }
  }, [disabledSv, isDisabled, loading, triggeredSv]);

  useEffect(() => {
    if (!loading && translateX.value > 0 && !triggeredSv.value) {
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
    }
  }, [loading, translateX, triggeredSv]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      const computedMax = Math.max(80, width - TRACK_PADDING * 2 - THUMB_SIZE);
      maxDragSv.value = computedMax;
    },
    [maxDragSv],
  );

  const completeTrigger = useCallback(() => {
    if (disabled || loading) return;
    setSwipingComplete(true);
    onTrigger();
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      triggeredSv.value = false;
      setSwipingComplete(false);
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
    }, 360);
  }, [disabled, loading, onTrigger, translateX, triggeredSv]);

  const handleTapSweep = useCallback(() => {
    if (isDisabled || triggeredSv.value) return;
    triggeredSv.value = true;
    translateX.value = withTiming(maxDragSv.value, { duration: 170 }, (finished) => {
      'worklet';
      if (finished) {
        scheduleOnRN(completeTrigger);
      }
    });
  }, [completeTrigger, isDisabled, maxDragSv, translateX, triggeredSv]);

  const panGesture = usePanGesture({
    enabled: !isDisabled,
    activeOffsetX: 6,
    failOffsetY: [-20, 20],
    onUpdate: (event) => {
      'worklet';
      if (disabledSv.value || triggeredSv.value) return;
      translateX.value = Math.max(0, Math.min(maxDragSv.value, event.translationX));
    },
    onDeactivate: (event) => {
      'worklet';
      if (disabledSv.value || triggeredSv.value) return;
      const threshold = maxDragSv.value * COMPLETE_RATIO;
      if (!event.canceled && (event.translationX >= threshold || event.velocityX > FLICK_VELOCITY_X)) {
        triggeredSv.value = true;
        translateX.value = withTiming(maxDragSv.value, { duration: 130 }, (finished) => {
          'worklet';
          if (finished) {
            scheduleOnRN(completeTrigger);
          }
        });
      } else {
        translateX.value = withSpring(0, { damping: 16, stiffness: 220 });
      }
    },
  });

  const thumbAnimatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      translateX.value,
      [0, Math.max(1, maxDragSv.value)],
      [1, 1.06],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX: translateX.value }, { scale }],
    };
  });

  const fillAnimatedStyle = useAnimatedStyle(() => {
    const maxDrag = Math.max(1, maxDragSv.value);
    return {
      width: THUMB_SIZE + TRACK_PADDING * 2 + translateX.value,
      opacity: interpolate(translateX.value, [0, maxDrag * 0.25, maxDrag], [0, 0.72, 1], Extrapolation.CLAMP),
    };
  });

  const labelAnimatedStyle = useAnimatedStyle(() => {
    const maxDrag = Math.max(1, maxDragSv.value);
    return {
      opacity: interpolate(translateX.value, [0, maxDrag * 0.45], [1, 0], Extrapolation.CLAMP),
    };
  });

  const confirmAnimatedStyle = useAnimatedStyle(() => {
    const maxDrag = Math.max(1, maxDragSv.value);
    return {
      opacity: interpolate(translateX.value, [maxDrag * 0.45, maxDrag * 0.85], [0, 1], Extrapolation.CLAMP),
    };
  });

  const textColor = isDisabled && !loading ? colors.onDisabled : colors.onPrimary;
  const thumbBg = colors.surfaceContainerLowest;
  const thumbIconColor = isDisabled && !loading ? colors.onSurfaceVariant : colors.primaryContainer;

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        onLayout={handleLayout}
        style={[
          styles.track,
          {
            height: TRACK_HEIGHT,
            borderRadius: radii.full,
            backgroundColor: isDisabled && !loading ? colors.disabledContainer : colors.primaryContainer,
          },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.progressFill,
            {
              borderRadius: radii.full,
              backgroundColor: colors.primary,
            },
            fillAnimatedStyle,
          ]}
        />

        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled: isDisabled, busy: loading }}
          disabled={isDisabled}
          onPress={handleTapSweep}
          style={styles.pressOverlay}
          testID={testID}
        >
          <View style={styles.labelsContainer} pointerEvents="none">
            <Animated.Text
              allowFontScaling
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
              style={[
                getTextStyle('label-lg', fontsLoaded),
                styles.centerLabel,
                { color: textColor },
                labelAnimatedStyle,
              ]}
            >
              {loading ? 'Confirming spot…' : label}
            </Animated.Text>
            <Animated.Text
              allowFontScaling
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
              style={[
                getTextStyle('label-lg', fontsLoaded),
                styles.confirmLabel,
                { color: colors.onPrimary },
                confirmAnimatedStyle,
              ]}
            >
              {confirmLabel}
            </Animated.Text>
          </View>
        </Pressable>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            elevation.level1,
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: radii.full,
              backgroundColor: thumbBg,
            },
            thumbAnimatedStyle,
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={thumbIconColor} />
          ) : (
            <AppIcon
              name={swipingComplete ? 'check' : iconName}
              size={20}
              color={thumbIconColor}
            />
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    padding: TRACK_PADDING,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  pressOverlay: {
    ...StyleSheet.flatten({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    }),
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: THUMB_SIZE + TRACK_PADDING * 2,
  },
  labelsContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    textAlign: 'center',
  },
  confirmLabel: {
    position: 'absolute',
    textAlign: 'center',
  },
  thumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
