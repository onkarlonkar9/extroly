/**
 * Snapchat-style map control panel.
 * Docked cleanly on the top-right below category chips so it never overlaps bottom sheets or empty cards.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
  onOpenLayers?: () => void;
  onBrowseList?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  locationLoading?: boolean;
  followMode?: boolean;
  onToggleFollow?: () => void;
  topOffset?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function MapControlButton({
  iconName,
  onPress,
  disabled,
  colors,
  active,
  accessibilityLabel,
  testID,
}: {
  iconName: AppIconName;
  onPress: () => void;
  disabled?: boolean;
  colors: ThemeColors;
  active?: boolean;
  accessibilityLabel: string;
  testID?: string;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.92, { damping: 15, stiffness: 300 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 15, stiffness: 300 });
      }}
      disabled={disabled}
      style={[
        styles.controlButton,
        {
          backgroundColor: active ? colors.primary : colors.surfaceContainerLowest,
          borderColor: active ? colors.primary : colors.outlineVariant,
          shadowColor: colors.shadow,
          opacity: disabled ? 0.5 : 1,
        },
        animatedStyle,
      ]}
    >
      <AppIcon
        name={iconName}
        size={19}
        color={active ? colors.onPrimary : colors.primary}
      />
    </AnimatedPressable>
  );
}

export function MapControlPanel({
  onRecenter,
  onCurrentLocation,
  onOpenLayers,
  onBrowseList,
  onZoomIn,
  onZoomOut,
  locationLoading,
  followMode,
  onToggleFollow,
  topOffset = 68,
}: MapControlPanelProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={[styles.rightPanel, { top: topOffset }]} pointerEvents="box-none">
      {onOpenLayers ? (
        <MapControlButton
          iconName="public"
          accessibilityLabel="Map style and layers"
          onPress={onOpenLayers}
          colors={colors}
          testID="map-layers-button"
        />
      ) : null}

      <MapControlButton
        iconName={followMode ? 'near_me' : 'my_location'}
        accessibilityLabel="Center on my location"
        onPress={onCurrentLocation}
        disabled={locationLoading}
        active={followMode}
        colors={colors}
        testID="map-location-button"
      />

      {followMode && onToggleFollow ? (
        <MapControlButton
          iconName="share_location"
          accessibilityLabel="Stop following location"
          onPress={onToggleFollow}
          active
          colors={colors}
          testID="map-follow-button"
        />
      ) : null}

      <MapControlButton
        iconName="explore"
        accessibilityLabel="Reset map to all Pune"
        onPress={onRecenter}
        colors={colors}
        testID="map-recenter-button"
      />

      {onBrowseList ? (
        <MapControlButton
          iconName="view_agenda"
          accessibilityLabel="Browse visible map plans"
          onPress={onBrowseList}
          colors={colors}
          testID="map-browse-cluster-button"
        />
      ) : null}

      {onZoomIn && onZoomOut ? (
        <View
          style={[
            styles.zoomCapsule,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
            testID="map-zoom-in"
            onPress={onZoomIn}
            style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
          >
            <AppIcon name="add" size={20} color={colors.primary} />
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: colors.outlineVariant }]} />
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
            testID="map-zoom-out"
            onPress={onZoomOut}
            style={({ pressed }) => [styles.zoomHalf, pressed && styles.pressed]}
          >
            <AppIcon name="remove" size={20} color={colors.primary} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rightPanel: {
    position: 'absolute',
    right: 12,
    gap: 6,
    zIndex: 45,
    alignItems: 'center',
  },
  controlButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  zoomCapsule: {
    width: 38,
    borderRadius: 19,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  zoomHalf: {
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  pressed: {
    opacity: 0.72,
  },
});
