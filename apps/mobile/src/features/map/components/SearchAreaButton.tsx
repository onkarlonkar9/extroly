/**
 * Snapchat-style "Search This Area" button
 * Appears when user pans map, slides down from top-center
 */
import React, { useEffect } from 'react';
import { Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface SearchAreaButtonProps {
  visible: boolean;
  loading?: boolean;
  onPress: () => void;
  topInset?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SearchAreaButton({ visible, loading, onPress, topInset = 0 }: SearchAreaButtonProps) {
  const { colors, fontsLoaded } = useTheme();
  const translateY = useSharedValue(-80);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, {
        damping: 18,
        stiffness: 180,
      });
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      translateY.value = withTiming(-80, { duration: 250 });
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [visible, opacity, translateY]);

  const handlePressIn = () => {
    scale.value = withSpring(0.94, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    opacity: opacity.value,
    top: topInset + 135, // Below header (70px) + chips (56px) + small gap (9px)
  }));

  if (!visible) return null;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
      style={[
        styles.button,
        {
          backgroundColor: colors.primary,
          shadowColor: colors.shadow,
        },
        animatedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.onPrimary} />
      ) : (
        <>
          <AppIcon name="refresh" size={20} color={colors.onPrimary} />
          <Text
            style={[
              getTextStyle('label-lg', fontsLoaded),
              { color: colors.onPrimary, marginLeft: 8, fontWeight: '600' },
            ]}
          >
            Search This Area
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 28,
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
});
