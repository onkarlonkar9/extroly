import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Platform } from 'react-native';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { IllustrationKey } from '../assets/illustrations';
import { resolveCategoryCoverIllustration } from '../assets/illustrations';
import { getTextStyle, useTheme } from '../theme';
import type { ActivitySummary } from '../models/activity';
import { Button } from './Button';
import { EditorialIllustration } from './EditorialIllustration';
import { IconButton } from './IconButton';

export type ActivityCardVariant =
  | 'HomeFeedRow'
  | 'ExploreResultCard'
  | 'MapPreviewCard'
  | 'SavedBookmarkCard'
  | 'OrganizerDashboardCard';

export interface ActivityCardProps {
  activity: ActivitySummary;
  variant?: ActivityCardVariant;
  onPress: () => void;
  onToggleSave?: () => void;
  isSaving?: boolean;
  pendingRequestCount?: number;
  onReviewRequests?: () => void;
  onChatPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function shortHostName(name: string): string {
  const [first = 'Host', ...rest] = name.trim().split(/\s+/);
  const lastInitial = rest.at(-1)?.charAt(0);
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

function scheduleParts(value: string): { short: string; accessible: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    return { short: 'Time to be announced', accessible: 'Time to be announced' };
  const day = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
  return { short: `${day} · ${time}`, accessible: `${day}, ${time}` };
}

export function activityCardAccessibilityLabel(activity: ActivitySummary): string {
  const schedule = scheduleParts(activity.startTime).accessible;
  const filled = `${activity.joinedCount} of ${activity.maxParticipants} spots filled`;
  const distance =
    activity.roundedDistanceKm === null
      ? ''
      : `, about ${activity.roundedDistanceKm} kilometers away`;
  return `${activity.title}, ${schedule} in ${activity.neighborhood.name}, hosted by ${shortHostName(activity.host.displayName)}, ${activity.costLabel}, ${filled}${distance}`;
}

function SavedStatus({ activity }: { activity: ActivitySummary }): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();
  const label =
    activity.viewerStatus === 'HOST'
      ? 'Hosting'
      : activity.viewerStatus === 'JOINED'
        ? 'Going'
        : activity.viewerStatus === 'PENDING'
          ? 'Request pending'
          : activity.status === 'CANCELLED'
            ? 'Cancelled'
            : activity.status === 'COMPLETED' || activity.status === 'EXPIRED'
              ? 'Ended'
              : null;

  if (!label) return null;

  return (
    <View style={[styles.statusPill, { backgroundColor: colors.secondaryContainer }]}>
      <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}>
        {label}
      </Text>
    </View>
  );
}

function ActivityArtwork({
  activity,
  size,
}: {
  activity: ActivitySummary;
  size: number;
}): React.JSX.Element {
  const { radii } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const remoteCover = /^https?:\/\//i.test(activity.coverUrl) && !imageFailed;
  const illustration = resolveCategoryCoverIllustration(activity.category.slug);

  if (!remoteCover) {
    return (
      <EditorialIllustration
        name={illustration.key as IllustrationKey}
        width={size}
        height={size}
        borderRadius={14}
      />
    );
  }

  return (
    <Image
      source={{ uri: activity.coverUrl }}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={120}
      onError={() => setImageFailed(true)}
      style={{ width: size, height: size, borderRadius: radii.md }}
      accessibilityLabel={`${activity.category.name} activity cover`}
    />
  );
}

function SpotRing({ activity }: { activity: ActivitySummary }): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const urgencyColor = activity.isFull
    ? colors.onSurfaceVariant
    : activity.spotsLeft <= 1
      ? colors.error
      : colors.primary;

  return (
    <View
      accessibilityElementsHidden={Platform.OS === 'web' ? undefined : true}
      importantForAccessibility={Platform.OS === 'web' ? undefined : 'no-hide-descendants'}
      style={[
        styles.spotRing,
        {
          borderRadius: radii.full,
          borderColor: activity.isFull ? colors.disabledOutline : urgencyColor,
          backgroundColor: activity.isFull
            ? colors.surfaceContainerHigh
            : colors.surfaceContainerLowest,
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[getTextStyle('mono-sm', fontsLoaded), styles.spotText, { color: urgencyColor }]}
      >
        {activity.joinedCount}/{activity.maxParticipants}
      </Text>
      {activity.isFull ? (
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: urgencyColor }]}>Full</Text>
      ) : null}
    </View>
  );
}

function MetaLine({
  activity,
  variant,
}: {
  activity: ActivitySummary;
  variant: ActivityCardVariant;
}) {
  const { colors, fontsLoaded } = useTheme();
  const schedule = scheduleParts(activity.startTime).short;
  const distance =
    variant === 'ExploreResultCard' && activity.roundedDistanceKm !== null
      ? ` · ~${activity.roundedDistanceKm} km`
      : '';
  const location = `${activity.neighborhood.name} · ${schedule}${distance}`;

  return (
    <View style={styles.metaLine}>
      <Text
        numberOfLines={1}
        style={[
          getTextStyle('body-sm', fontsLoaded),
          styles.metaText,
          { color: colors.onSurfaceVariant },
        ]}
      >
        {location}
      </Text>
    </View>
  );
}

export function ActivityCard({
  activity,
  variant = 'HomeFeedRow',
  onPress,
  onToggleSave,
  isSaving = false,
  pendingRequestCount = 0,
  onReviewRequests,
  onChatPress,
  style,
  testID,
}: ActivityCardProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const isMapCard = variant === 'MapPreviewCard';
  const isOrganizerCard = variant === 'OrganizerDashboardCard';
  const isSavedCard = variant === 'SavedBookmarkCard';
  const showSpotRing = !isMapCard && !isSavedCard;

  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radii.xl,
          backgroundColor: isSavedCard ? colors.surfaceContainerLowest : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
        },
        isMapCard ? elevation.level2 : undefined,
        style,
      ]}
      testID={testID ?? `activity-card-${variant}`}
    >
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={activityCardAccessibilityLabel(activity)}
        accessibilityHint="Opens activity details. Exact meetup instructions are only available after confirmation."
        onPress={onPress}
        style={({ pressed }) => [
          styles.cardBody,
          isMapCard && styles.mapCardBody,
          onToggleSave && styles.cardBodyWithBookmark,
          pressed && styles.pressed,
        ]}
      >
        <ActivityArtwork activity={activity} size={isMapCard ? 72 : 64} />
        <View style={styles.copy}>
          {isMapCard ? (
            <View style={[styles.scheduleBadge, { backgroundColor: colors.secondaryContainer }]}>
              <Text
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  { color: colors.onSecondaryContainer },
                ]}
              >
                {scheduleParts(activity.startTime).short}
              </Text>
            </View>
          ) : null}
          <Text
            numberOfLines={variant === 'OrganizerDashboardCard' ? 2 : 1}
            style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
          >
            {activity.title}
          </Text>
          {!isMapCard ? <MetaLine activity={activity} variant={variant} /> : null}
          {isMapCard ? (
            <Text
              numberOfLines={1}
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {activity.venueName} · {activity.neighborhood.name}
            </Text>
          ) : null}
          {!isOrganizerCard && !isMapCard ? (
            <View style={styles.hostLine}>
              <Text
                numberOfLines={1}
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  styles.hostText,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {shortHostName(activity.host.displayName)} · {activity.costLabel}
              </Text>
            </View>
          ) : null}
          {isSavedCard ? <SavedStatus activity={activity} /> : null}
          {isOrganizerCard && pendingRequestCount > 0 ? (
            <View style={[styles.pendingPill, { backgroundColor: colors.secondaryContainer }]}>
              <Text
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  { color: colors.onSecondaryContainer },
                ]}
              >
                {pendingRequestCount} pending {pendingRequestCount === 1 ? 'request' : 'requests'}
              </Text>
            </View>
          ) : null}
        </View>
        {showSpotRing ? <SpotRing activity={activity} /> : null}
      </Pressable>

      {isMapCard ? (
        <View style={[styles.mapFooter, { borderTopColor: colors.outlineVariant }]}>
          <Text
            numberOfLines={1}
            style={[
              getTextStyle('label-sm', fontsLoaded),
              styles.mapFooterText,
              { color: colors.onSurfaceVariant },
            ]}
          >
            {shortHostName(activity.host.displayName)} · {activity.joinedCount}/
            {activity.maxParticipants} going
          </Text>
          <Button label="View plan" compact onPress={onPress} />
        </View>
      ) : null}

      {isOrganizerCard ? (
        <View style={[styles.organizerFooter, { borderTopColor: colors.outlineVariant }]}>
          {onReviewRequests ? (
            <Button
              label="Review requests"
              compact
              variant="secondary"
              onPress={onReviewRequests}
              disabled={pendingRequestCount === 0}
            />
          ) : null}
          {onChatPress ? (
            <Button label="Chat" compact variant="tertiary" onPress={onChatPress} />
          ) : null}
        </View>
      ) : null}

      {onToggleSave ? (
        <IconButton
          iconName="bookmark"
          accessibilityLabel={`${activity.isSaved ? 'Remove' : 'Save'} ${activity.title} ${activity.isSaved ? 'from' : 'to'} saved plans`}
          surface="neutral"
          filled={activity.isSaved}
          loading={isSaving}
          onPress={onToggleSave}
          style={[styles.bookmark, { backgroundColor: colors.surfaceContainerLowest }]}
          testID={testID ? `${testID}-bookmark` : `activity-card-${variant}-bookmark`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardBody: {
    minHeight: 88,
    padding: 12,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapCardBody: {
    alignItems: 'flex-start',
  },
  cardBodyWithBookmark: {
    paddingRight: 52,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  metaLine: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    flex: 1,
    minWidth: 0,
  },
  hostLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hostText: {
    flexShrink: 1,
  },
  spotRing: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotText: {
    fontSize: 10,
    lineHeight: 13,
  },
  bookmark: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  scheduleBadge: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  mapFooter: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mapFooterText: {
    flex: 1,
    minWidth: 0,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pendingPill: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  organizerFooter: {
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  pressed: {
    opacity: 0.86,
  },
});
