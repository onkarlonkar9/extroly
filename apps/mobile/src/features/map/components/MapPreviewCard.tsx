import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { AppIcon, Button, IconButton } from '../../../shared/components';
import { resolveCategoryCoverIllustration } from '../../../shared/assets/illustrations';
import { EditorialIllustration } from '../../../shared/components/EditorialIllustration';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { MapPreview } from '../api/mapApi';

function scheduleLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function MapPreviewCard({
  preview,
  loading,
  error,
  onClose,
  onRetry,
  onViewPlan,
}: {
  preview?: MapPreview;
  loading: boolean;
  error: boolean;
  onClose: () => void;
  onRetry: () => void;
  onViewPlan: (activityId: string) => void;
}): React.JSX.Element {
  const { colors, elevation, fontsLoaded, motion, radii } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const slideY = React.useRef(new Animated.Value(28)).current;
  const distance = preview?.roundedDistanceKm;
  const remoteCover =
    preview !== undefined && /^https?:\/\//i.test(preview.coverUrl) && !imageFailed;
  const coverIllustration = preview
    ? resolveCategoryCoverIllustration(preview.category.slug)
    : null;

  useEffect(() => setImageFailed(false), [preview?.coverUrl, preview?.id]);

  useEffect(() => {
    const duration = motion.getDuration('surfaceEnter');
    if (duration === 0) {
      slideY.setValue(0);
      return undefined;
    }
    slideY.setValue(28);
    const animation = Animated.timing(slideY, {
      toValue: 0,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, preview?.id, slideY]);

  return (
    <Animated.View
      accessibilityViewIsModal={false}
      style={[
        styles.card,
        elevation.level2,
        {
          borderRadius: radii.xl,
          borderColor: colors.outlineVariant,
          backgroundColor: colors.surfaceContainerLowest,
        },
        { transform: [{ translateY: slideY }] },
      ]}
      testID="map-preview-card"
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[
            getTextStyle('title-sm', fontsLoaded),
            styles.heading,
            { color: colors.onSurface },
          ]}
        >
          {loading
            ? 'Loading plan…'
            : error
              ? 'Plan unavailable'
              : (preview?.title ?? 'Plan preview')}
        </Text>
        <IconButton
          iconName="close"
          accessibilityLabel="Close activity preview"
          size="compact"
          surface="neutral"
          onPress={onClose}
          testID="map-preview-close"
        />
      </View>

      {loading ? (
        <View style={styles.stateRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Loading activity details
          </Text>
        </View>
      ) : error || !preview ? (
        <View style={styles.stateRow}>
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.copy,
              { color: colors.onSurfaceVariant },
            ]}
          >
            This plan is no longer available. Try another pin.
          </Text>
          <Button label="Retry" compact variant="tertiary" onPress={onRetry} />
        </View>
      ) : (
        <>
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${preview.title}, ${preview.venueName}, ${preview.neighborhoodName}`}
            accessibilityHint="Opens the full plan. Private meetup instructions stay hidden until you are confirmed."
            onPress={() => onViewPlan(preview.id)}
            style={styles.content}
          >
            {remoteCover && preview ? (
              <Image
                source={{ uri: preview.coverUrl }}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={120}
                onError={() => setImageFailed(true)}
                style={[styles.art, { borderRadius: radii.md }]}
                accessibilityLabel={`${preview.category.name} activity cover`}
              />
            ) : coverIllustration ? (
              <EditorialIllustration
                name={coverIllustration.key}
                width={64}
                height={64}
                borderRadius={radii.md}
              />
            ) : (
              <View style={[styles.art, { backgroundColor: colors.secondaryContainer }]}>
                <AppIcon name="map" size={24} color={colors.onSecondaryContainer} />
              </View>
            )}
            <View style={styles.copy}>
              <View style={[styles.schedulePill, { backgroundColor: colors.secondaryContainer }]}>
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSecondaryContainer },
                  ]}
                >
                  {scheduleLabel(preview.startTime)}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {preview.venueName} · {preview.neighborhoodName}
              </Text>
              <Text
                numberOfLines={1}
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {preview.hostFirstName} · {preview.joinedCount}/{preview.maxParticipants} going ·{' '}
                {preview.costLabel}
                {distance === null ? '' : ` · ~${distance} km`}
              </Text>
            </View>
          </Pressable>
          <View style={[styles.footer, { borderTopColor: colors.outlineVariant }]}>
            <Text
              numberOfLines={1}
              style={[
                getTextStyle('label-sm', fontsLoaded),
                styles.copy,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {preview.category.name} plan · meetup details unlock after confirmation
            </Text>
            <Button label="View plan" compact onPress={() => onViewPlan(preview.id)} />
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, paddingHorizontal: 14, paddingTop: 8, overflow: 'hidden' },
  header: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flex: 1, minWidth: 0 },
  content: {
    minHeight: 82,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  art: { width: 64, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  schedulePill: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  footer: {
    minHeight: 50,
    borderTopWidth: 1,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stateRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
