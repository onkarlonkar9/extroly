import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, ExtrolyBrandMark } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { BootstrapError } from '../store/authStore';

export function StartupSplash({
  error,
  onRetry,
  onSignOut,
  testID = 'auth-splash',
}: {
  error?: BootstrapError | null;
  onRetry?: () => void;
  onSignOut?: () => void;
  testID?: string;
}): React.JSX.Element {
  const { colors, fontsLoaded, motion } = useTheme();
  const pulse = useRef(new Animated.Value(0.86)).current;

  useEffect(() => {
    if (motion.reducedMotion) {
      pulse.setValue(1);
      return undefined;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 0.86,
          duration: 1100,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [motion.reducedMotion, pulse]);

  return (
    <View
      accessibilityLabel="Extroly — Loading session"
      accessibilityLiveRegion="polite"
      style={[styles.root, { backgroundColor: colors.primaryContainer }]}
      testID={testID}
    >
      <View style={styles.brand}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseRing,
            {
              borderColor: colors.onPrimaryContainer,
              opacity: motion.reducedMotion ? 0.65 : 0.45,
              transform: [{ scale: motion.reducedMotion ? 1 : pulse }],
            },
          ]}
        />
        <View style={[styles.tile, { backgroundColor: colors.surfaceContainerLowest }]}>
          <ExtrolyBrandMark variant="splash" size={46} />
        </View>
        <Text
          style={[
            getTextStyle('display-lg-mobile', fontsLoaded),
            styles.wordmark,
            { color: colors.onPrimary },
          ]}
        >
          EXTROLY
        </Text>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onPrimaryContainer }]}>
          Create your own circle.
        </Text>
      </View>

      {error ? (
        <View
          accessibilityRole="alert"
          style={[styles.retryCard, { backgroundColor: colors.surfaceContainerLowest }]}
        >
          <Text
            accessibilityRole="header"
            style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
          >
              Couldn't reach EXTROLY
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {error.message}
          </Text>
          {onRetry ? <Button label="Retry" fullWidth onPress={onRetry} /> : null}
          {onSignOut ? (
            <Button label="Sign out" variant="tertiary" fullWidth onPress={onSignOut} />
          ) : null}
        </View>
      ) : (
        <View
          accessibilityLabel="Loading"
          accessibilityRole="progressbar"
          style={[styles.loadingTrack, { backgroundColor: colors.onPrimaryContainer }]}
        >
          <Animated.View
            style={[
              styles.loadingFill,
              {
                backgroundColor: colors.onPrimary,
                transform: [
                  {
                    translateX: pulse.interpolate({
                      inputRange: [0.86, 1],
                      outputRange: [-32, 16],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 40 },
  brand: { position: 'relative', alignItems: 'center', gap: 8 },
  tile: { width: 80, height: 80, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  pulseRing: {
    position: 'absolute',
    top: 0,
    left: '50%',
    marginLeft: -56,
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
  },
  wordmark: { marginTop: 12 },
  loadingTrack: {
    position: 'absolute',
    bottom: 32,
    left: 24,
    right: 24,
    alignSelf: 'center',
    maxWidth: 210,
    height: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  loadingFill: { width: 56, height: 3, borderRadius: 99 },
  retryCard: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    right: 24,
    alignSelf: 'center',
    maxWidth: 358,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
});
