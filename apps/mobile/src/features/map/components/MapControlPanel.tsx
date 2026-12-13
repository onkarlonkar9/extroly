/**
 * Snapchat-style map control panel
 * Floating buttons: Recenter, Current Location, Zoom controls
 */
import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { AppIcon, type AppIconName } from '../../../shared/components';
import { useTheme, type ThemeColors } from '../../../shared/theme';

interface MapControlPanelProps {
  onRecenter: () => void;
  onCurrentLocation: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  locationLoading?: boolean;
  followMode?: boolean;
  onToggleFollow?: () => void;
  bottomInset?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function MapControlButton({
  iconName,
  onPress,
  disabled,
  colors,
}: {
  iconName: AppIconName;
  onPress: () => void;
  disabled?: boolean;
  colors: ThemeColors;
}) {
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.9, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={[
        styles.controlButton,
        {
          backgroundColor: colors.surface,
          shadowColor: colors.shadow,
          opacity: disabled ? 0.5 : 1,
        },
        animatedStyle,
      ]}
    >
      <AppIcon name={iconName} size={22} color={colors.primary} />
    </AnimatedPressable>
  );
}

export function MapControlPanel({
  onRecenter,
  onCurrentLocation,
  onZoomIn,
  onZoomOut,
  locationLoading,
  followMode,
  onToggleFollow,
  bottomInset = 0,
}: MapControlPanelProps) {
  const { colors } = useTheme();

  return (
    <>
      {/* Right side controls */}
      <View style={[styles.rightPanel, { bottom: 100 + bottomInset }]}>
        {/* Current location button */}
        <MapControlButton
          iconName={followMode ? 'near_me' : 'my_location'}
          onPress={onCurrentLocation}
          disabled={locationLoading}
          colors={colors}
        />
        
        {/* Follow mode toggle (if enabled) */}
        {followMode && onToggleFollow && (
          <MapControlButton
            iconName="share_location"
            onPress={onToggleFollow}
            colors={colors}
          />
        )}

        {/* Recenter/compass button */}
        <MapControlButton iconName="explore" onPress={onRecenter} colors={colors} />

        {/* Zoom controls (optional) */}
        {onZoomIn && (
          <MapControlButton iconName="add" onPress={onZoomIn} colors={colors} />
        )}
        {onZoomOut && (
          <MapControlButton iconName="remove" onPress={onZoomOut} colors={colors} />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  rightPanel: {
    position: 'absolute',
    right: 16,
    gap: 12,
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
});
