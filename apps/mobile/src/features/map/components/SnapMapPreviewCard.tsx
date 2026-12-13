/**
 * Snapchat-style bottom preview card for activity quick view
 * Features: Swipe up for full details, swipe down to dismiss, quick actions
 */
import React, { useCallback } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { AppIcon, Avatar, Button, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { ActivityPreview } from '../api/mapApi';

interface SnapMapPreviewCardProps {
  activity: ActivityPreview;
  onQuickJoin: () => void;
  onViewFull: () => void;
  onDismiss: () => void;
  visible: boolean;
  bottomInset?: number;
}

const SWIPE_THRESHOLD = 100;
const VELOCITY_THRESHOLD = 500;

export function SnapMapPreviewCard({
  activity,
  onQuickJoin,
  onViewFull,
  onDismiss,
  visible,
  bottomInset = 0,
}: SnapMapPreviewCardProps) {
  const { colors, fontsLoaded } = useTheme();
  const translateY = useSharedValue(300);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, {
        damping: 20,
        stiffness: 200,
      });
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      translateY.value = withTiming(300, { duration: 250 });
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [visible, opacity, translateY]);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      // Allow swipe down (dismiss) and swipe up (expand)
      translateY.value = event.translationY;
    })
    .onEnd((event) => {
      // Swipe down to dismiss
      if (event.translationY > SWIPE_THRESHOLD || event.velocityY > VELOCITY_THRESHOLD) {
        translateY.value = withTiming(300, { duration: 200 });
        runOnJS(onDismiss)();
      }
      // Swipe up to expand
      else if (
        event.translationY < -SWIPE_THRESHOLD ||
        event.velocityY < -VELOCITY_THRESHOLD
      ) {
        runOnJS(onViewFull)();
      }
      // Snap back to position
      else {
        translateY.value = withSpring(0, {
          damping: 20,
          stiffness: 200,
        });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, translateY.value) }],
    opacity: opacity.value,
  }));

  const handleQuickJoin = useCallback(() => {
    onQuickJoin();
  }, [onQuickJoin]);

  if (!visible) return null;

  const participantCount = activity.participantCount ?? 0;
  const maxParticipants = activity.maxParticipants ?? 0;
  const spotsLeft = maxParticipants - participantCount;
  const isAlmostFull = spotsLeft <= 2 && spotsLeft > 0;

  const resolvedCategoryIcon = (APP_ICON_NAMES as readonly string[]).includes(activity.categoryIcon)
    ? (activity.categoryIcon as AppIconName)
    : 'place';

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.container,
          {
            backgroundColor: colors.surface,
            shadowColor: colors.shadow,
            bottom: 100 + bottomInset,
          },
          animatedStyle,
        ]}
      >
        {/* Swipe handle indicator */}
        <View style={[styles.swipeHandle, { backgroundColor: colors.outline }]} />

        {/* Activity info row */}
        <View style={styles.contentRow}>
          {/* Category icon */}
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor: activity.categoryColor || colors.primary,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <AppIcon name={resolvedCategoryIcon} size={28} color={colors.onPrimary} />
          </View>

          {/* Activity details */}
          <View style={styles.detailsColumn}>
            <Text
              style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
              numberOfLines={1}
            >
              {activity.title}
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              numberOfLines={1}
            >
              {activity.venueName} · {activity.neighborhoodName}
            </Text>
            <View style={styles.metadataRow}>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {activity.startTime}
              </Text>
              <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outline }]}>
                {' '}
                •{' '}
              </Text>
              <Text
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  {
                    color: isAlmostFull ? colors.error : colors.onSurfaceVariant,
                    fontWeight: isAlmostFull ? '600' : '400',
                  },
                ]}
              >
                {participantCount}/{maxParticipants} going
              </Text>
              {activity.costLabel && (
                <>
                  <Text
                    style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outline }]}
                  >
                    {' '}
                    •{' '}
                  </Text>
                  <Text
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {activity.costLabel}
                  </Text>
                </>
              )}
            </View>
          </View>
        </View>

        {/* Participant preview avatars */}
        {activity.participantPreviews && activity.participantPreviews.length > 0 && (
          <View style={styles.participantsRow}>
            <View style={styles.avatarsContainer}>
              {activity.participantPreviews.slice(0, 4).map((participant, index) => (
                <View
                  key={participant.userId}
                  style={[
                    styles.avatarWrapper,
                    { marginLeft: index > 0 ? -8 : 0, borderColor: colors.surfaceContainerLowest },
                  ]}
                >
                  <Avatar
                    uri={participant.photoUrl}
                    name={participant.displayName}
                    size={28}
                  />
                </View>
              ))}
              {participantCount > 4 && (
                <View style={[styles.avatarWrapper, { marginLeft: -8 }]}>
                  <View style={[styles.moreAvatars, { backgroundColor: colors.surfaceVariant }]}>
                    <Text
                      style={[
                        getTextStyle('label-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      +{participantCount - 4}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.actionsRow}>
          {activity.joinMode === 'OPEN' ? (
            <>
              <Button
                label="Quick Join"
                variant="primary"
                onPress={handleQuickJoin}
                style={styles.actionButton}
                iconName="add"
              />
              <Button
                label="View Full"
                variant="secondary"
                onPress={onViewFull}
                style={styles.actionButton}
              />
            </>
          ) : (
            <>
              <Button
                label="Request"
                variant="primary"
                onPress={onViewFull}
                style={styles.actionButton}
                iconName="how_to_reg"
              />
              <Button
                label="View Full"
                variant="secondary"
                onPress={onViewFull}
                style={styles.actionButton}
              />
            </>
          )}
        </View>

        {/* Urgency banner (if almost full or starting soon) */}
        {(isAlmostFull || activity.isUrgent) && (
          <View style={[styles.urgencyBanner, { backgroundColor: colors.errorContainer }]}>
            <AppIcon name="schedule" size={16} color={colors.onErrorContainer} />
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onErrorContainer, marginLeft: 6 },
              ]}
            >
              {isAlmostFull ? `Only ${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} left!` : 'Starting soon'}
            </Text>
          </View>
        )}

        {/* Swipe up hint */}
        <Pressable onPress={onViewFull} style={styles.swipeHint}>
          <AppIcon name="double_arrow" size={20} color={colors.outline} />
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outline }]}>
            Swipe up for full details
          </Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    padding: 16,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 12,
  },
  swipeHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  contentRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  detailsColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  participantsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    borderRadius: 14,
    borderWidth: 2,
  },
  moreAvatars: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    height: 44,
  },
  urgencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 12,
    marginTop: 12,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingVertical: 4,
  },
});
