/**
 * Snapchat-style bottom preview card for activity quick view.
 * Supports smooth swipe up for full details, swipe down to dismiss, confirmed member shortcuts, and Quick Join.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, Avatar, Button, type AppIconName } from '../../../shared/components';
import { APP_ICON_NAMES } from '../../../shared/components/iconGlyphs';
import { getTextStyle, useTheme } from '../../../shared/theme';
import {
  formatCompactScheduleDate,
  formatScheduleTime,
} from '../../activities/utils/scheduleSelection';
import type { ActivityPreview } from '../api/mapApi';
import { resolveMapCategory } from '../mapboxStyle';

export interface SnapMapPreviewCardProps {
  activity: ActivityPreview;
  onQuickJoin: () => void;
  onViewFull: () => void;
  onOpenChat?: () => void;
  onDismiss: () => void;
  joining?: boolean;
  visible: boolean;
  bottomInset?: number;
}

const SWIPE_DISMISS_OFFSET = 72;
const SWIPE_EXPAND_OFFSET = 64;
const VELOCITY_THRESHOLD = 420;
const OFFSCREEN_Y = 340;

function formatPreviewSchedule(startIso: string): string {
  const date = new Date(startIso);
  if (Number.isNaN(date.getTime())) return startIso;
  return `${formatCompactScheduleDate(date)} · ${formatScheduleTime(date)}`;
}

export function SnapMapPreviewCard({
  activity,
  onQuickJoin,
  onViewFull,
  onOpenChat,
  onDismiss,
  joining = false,
  visible,
  bottomInset = 0,
}: SnapMapPreviewCardProps): React.JSX.Element | null {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const [shouldRender, setShouldRender] = useState(visible);
  const translateY = useSharedValue(visible ? 0 : OFFSCREEN_Y);
  const opacity = useSharedValue(visible ? 1 : 0);

  const finishClose = useCallback(() => {
    setShouldRender(false);
  }, []);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      translateY.value = OFFSCREEN_Y;
      opacity.value = 0;
      translateY.value = withSpring(0, { damping: 20, stiffness: 220 });
      opacity.value = withTiming(1, { duration: 180 });
      return;
    }

    opacity.value = withTiming(0, { duration: 160 });
    translateY.value = withTiming(OFFSCREEN_Y, { duration: 180 }, (finished) => {
      'worklet';
      if (finished) {
        scheduleOnRN(finishClose);
      }
    });
  }, [visible, opacity, translateY, finishClose]);

  const animateDismiss = useCallback(() => {
    opacity.value = withTiming(0, { duration: 160 });
    translateY.value = withTiming(OFFSCREEN_Y, { duration: 180 }, (finished) => {
      'worklet';
      if (finished) {
        scheduleOnRN(onDismiss);
      }
    });
  }, [onDismiss, opacity, translateY]);

  const panGesture = usePanGesture({
    activeOffsetY: [-6, 6],
    failOffsetX: [-28, 28],
    onUpdate: (event) => {
      'worklet';
      const dy = event.translationY;
      translateY.value = dy < 0 ? Math.max(-150, dy * 0.8) : dy;
      opacity.value = dy > 0 ? Math.max(0.25, 1 - dy / OFFSCREEN_Y) : 1;
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) {
        translateY.value = withSpring(0, { damping: 20, stiffness: 240 });
        opacity.value = withTiming(1, { duration: 140 });
        return;
      }

      if (event.translationY > SWIPE_DISMISS_OFFSET || event.velocityY > VELOCITY_THRESHOLD) {
        opacity.value = withTiming(0, { duration: 160 });
        translateY.value = withTiming(OFFSCREEN_Y, { duration: 180 }, (finished) => {
          'worklet';
          if (finished) {
            scheduleOnRN(onDismiss);
          }
        });
      } else if (
        event.translationY < -SWIPE_EXPAND_OFFSET ||
        event.velocityY < -VELOCITY_THRESHOLD
      ) {
        translateY.value = withTiming(-56, { duration: 110 }, (finished) => {
          'worklet';
          if (finished) {
            translateY.value = withSpring(0, { damping: 20, stiffness: 220 });
            scheduleOnRN(onViewFull);
          }
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 240 });
        opacity.value = withTiming(1, { duration: 140 });
      }
    },
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const handlePrimaryAction = useCallback(() => {
    if (activity.viewerStatus === 'HOST' || activity.viewerStatus === 'JOINED') {
      if (onOpenChat) {
        onOpenChat();
      } else {
        onViewFull();
      }
      return;
    }
    if (activity.isPaidExperience) {
      onViewFull();
      return;
    }
    onQuickJoin();
  }, [activity.isPaidExperience, activity.viewerStatus, onOpenChat, onQuickJoin, onViewFull]);

  if (!shouldRender && !visible) return null;

  const participantCount = activity.participantCount ?? 0;
  const maxParticipants = activity.maxParticipants ?? 0;
  const spotsLeft = Math.max(0, maxParticipants - participantCount);
  const isAlmostFull = spotsLeft <= 2 && spotsLeft > 0;
  const isFull = spotsLeft === 0;
  const canonicalCategory = resolveMapCategory(activity.categorySlug);
  const resolvedCategoryIcon: AppIconName =
    canonicalCategory.icon !== 'place'
      ? canonicalCategory.icon
      : (APP_ICON_NAMES as readonly string[]).includes(activity.categoryIcon)
        ? (activity.categoryIcon as AppIconName)
        : 'place';
  const scheduleLabel = formatPreviewSchedule(activity.startTime);
  const isConfirmed = activity.viewerStatus === 'HOST' || activity.viewerStatus === 'JOINED';
  const isPending = activity.viewerStatus === 'PENDING';

  const primaryLabel = isConfirmed
    ? 'Open Chat'
    : isPending
      ? 'Requested'
      : activity.isPaidExperience
        ? 'Book Pass'
        : isFull
          ? 'Waitlist'
          : activity.joinMode === 'APPROVAL_REQUIRED'
            ? 'Request'
            : 'Quick Join';

  const primaryIcon: AppIconName = isConfirmed
    ? 'chat'
    : isPending
      ? 'hourglass_top'
      : activity.isPaidExperience
        ? 'confirmation_number'
        : activity.joinMode === 'APPROVAL_REQUIRED'
          ? 'how_to_reg'
          : 'add';

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.container,
          elevation.level3,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderColor: colors.outlineVariant,
            bottom: 18 + bottomInset,
            borderRadius: radii['2xl'],
          },
          animatedStyle,
        ]}
        testID="snap-map-preview-card"
      >
        <View style={styles.topRow}>
          <View style={[styles.swipeHandle, { backgroundColor: colors.outlineVariant }]} />
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Close activity preview"
            onPress={animateDismiss}
            hitSlop={10}
            style={styles.closeBtn}
            testID="map-preview-close"
          >
            <AppIcon name="close" size={18} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>

        <View style={styles.badgeStrip}>
          <View
            style={[
              styles.categoryPill,
              {
                backgroundColor: canonicalCategory.color,
                borderRadius: radii.full,
              },
            ]}
          >
            <AppIcon name={resolvedCategoryIcon} size={13} color={colors.onPrimary} />
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onPrimary }]}>
              {activity.categoryName || canonicalCategory.label}
            </Text>
          </View>
          {activity.roundedDistanceKm !== null ? (
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              {activity.roundedDistanceKm.toFixed(1)} km away
            </Text>
          ) : null}
          {isConfirmed ? (
            <View
              style={[
                styles.statusTag,
                { backgroundColor: colors.tertiaryContainer, borderRadius: radii.full },
              ]}
            >
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onTertiaryContainer }]}
              >
                {activity.viewerStatus === 'HOST' ? 'Hosting' : 'Going'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.contentRow}>
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor: activity.categoryColor || canonicalCategory.color,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <AppIcon name={resolvedCategoryIcon} size={26} color={colors.onPrimary} />
          </View>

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
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}
                numberOfLines={1}
              >
                {scheduleLabel}
              </Text>
              <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outline }]}>
                {' '}
                ·{' '}
              </Text>
              <Text
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  { color: isAlmostFull ? colors.error : colors.onSurfaceVariant },
                ]}
              >
                {participantCount}/{maxParticipants}
              </Text>
              {activity.costLabel ? (
                <>
                  <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.outline }]}>
                    {' '}
                    ·{' '}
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
              ) : null}
            </View>
          </View>
        </View>

        {activity.participantPreviews && activity.participantPreviews.length > 0 ? (
          <View style={styles.participantsRow}>
            <View style={styles.avatarsContainer}>
              {activity.participantPreviews.slice(0, 4).map((participant, index) => (
                <View
                  key={participant.userId}
                  style={[
                    styles.avatarWrapper,
                    {
                      marginLeft: index > 0 ? -8 : 0,
                      borderColor: colors.surfaceContainerLowest,
                    },
                  ]}
                >
                  <Avatar
                    uri={participant.photoUrl}
                    name={participant.displayName}
                    size={28}
                  />
                </View>
              ))}
              {participantCount > 4 ? (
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
              ) : null}
            </View>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                styles.goingCopy,
                { color: colors.onSurfaceVariant },
              ]}
              numberOfLines={1}
            >
              Hosted by {activity.hostFirstName}
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Button
            label={primaryLabel}
            variant={isPending ? 'secondary' : 'primary'}
            onPress={handlePrimaryAction}
            loading={joining}
            disabled={isPending || joining}
            style={styles.actionButton}
            iconName={primaryIcon}
            testID="map-preview-primary-action"
          />
          <Button
            label={isConfirmed ? 'View Plan' : 'View Full'}
            variant="secondary"
            onPress={onViewFull}
            style={styles.actionButton}
            testID="map-preview-view-full"
          />
        </View>

        {(isAlmostFull || isFull) && !isConfirmed ? (
          <View style={[styles.urgencyBanner, { backgroundColor: colors.errorContainer }]}>
            <AppIcon name="schedule" size={15} color={colors.onErrorContainer} />
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onErrorContainer, marginLeft: 6 },
              ]}
            >
              {isFull
                ? 'This plan is currently full'
                : `Only ${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} left`}
            </Text>
          </View>
        ) : null}

        <Pressable onPress={onViewFull} style={styles.swipeHint} testID="map-preview-swipe-hint">
          <AppIcon name="double_arrow" size={16} color={colors.outline} />
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Swipe up for full plan & venue
          </Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 14,
    right: 14,
    padding: 16,
    borderWidth: 1,
    zIndex: 60,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  swipeHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    top: -4,
    padding: 4,
  },
  badgeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusTag: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  contentRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  detailsColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  participantsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  goingCopy: {
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
  },
  urgencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 10,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 2,
  },
});
