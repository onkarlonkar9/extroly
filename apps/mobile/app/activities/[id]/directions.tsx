import React, { useEffect } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useActivityDetailQuery } from '../../../src/features/activities/hooks/useActivityDetail';
import { VenueLocationMap } from '../../../src/features/map/components/VenueLocationMap';
import { PUNE_MAP_CENTER } from '../../../src/features/map/mapboxStyle';
import { AppIcon } from '../../../src/shared/components/AppIcon';
import { Button } from '../../../src/shared/components/Button';
import { EmptyState } from '../../../src/shared/components/EmptyState';
import { IconButton } from '../../../src/shared/components/IconButton';
import { SkeletonLoader } from '../../../src/shared/components/SkeletonLoader';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

export default function ActivityDirectionsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const query = useActivityDetailQuery(activityId);
  const activity = query.data;
  const showToast = useToastStore((state) => state.showToast);
  const isConfirmed = activity?.viewerStatus === 'HOST' || activity?.viewerStatus === 'JOINED';

  useEffect(() => {
    if ((query.isError && !activity) || (activity && !isConfirmed)) {
      router.replace({ pathname: '/activities/[id]', params: { id: activityId } });
    }
  }, [activity, activityId, isConfirmed, query.isError, router]);

  const openExternalMaps = async (): Promise<void> => {
    if (!activity || !isConfirmed) return;
    const destination =
      activity.latitude !== null && activity.longitude !== null
        ? `${activity.latitude},${activity.longitude}`
        : `${activity.venueName}, ${activity.venueAddress}`;
    const encoded = encodeURIComponent(destination);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${encoded}`
        : `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
    try {
      await Linking.openURL(url);
    } catch {
      showToast({ message: 'Maps could not be opened. Copy the venue address instead.' });
    }
  };

  const copyAddress = async (): Promise<void> => {
    if (!activity || !isConfirmed) return;
    const address = [activity.venueName, activity.venueAddress, activity.meetingPointInstructions]
      .filter(Boolean)
      .join('\n');
    try {
      const copied = await Clipboard.setStringAsync(address);
      showToast({ message: copied ? 'Meetup details copied.' : 'Couldn’t copy meetup details.' });
    } catch {
      showToast({ message: 'Couldn’t copy meetup details.' });
    }
  };

  if (query.isPending || !activity) {
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: colors.surfaceContainerLowest, paddingTop: insets.top + 12 },
        ]}
      >
        <SkeletonLoader
          variant="block"
          count={1}
          height={220}
          accessibilityLabel="Loading directions"
        />
        <SkeletonLoader variant="card" count={2} accessibilityLabel="Loading meetup details" />
      </View>
    );
  }

  if (!isConfirmed) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surfaceContainerLowest }]}>
        <EmptyState
          title="Directions are locked"
          message="Confirm your spot to see the exact meetup point."
          carded={false}
        />
      </View>
    );
  }

  const venueLat = activity.latitude ?? PUNE_MAP_CENTER[1];
  const venueLng = activity.longitude ?? PUNE_MAP_CENTER[0];

  return (
    <View style={[styles.screen, { backgroundColor: colors.surfaceContainerLowest }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton
          iconName="arrow_back"
          accessibilityLabel="Back to activity details"
          onPress={() => router.back()}
        />
        <Text
          accessibilityRole="header"
          style={[
            getTextStyle('headline-md', fontsLoaded),
            styles.headerTitle,
            { color: colors.onSurface },
          ]}
        >
          Directions
        </Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 24) + 32 },
        ]}
      >
        <VenueLocationMap
          latitude={venueLat}
          longitude={venueLng}
          label={activity.neighborhood.name}
          categorySlug={activity.category.slug}
          categoryIcon={activity.category.iconName}
          zoomLevel={15.2}
          height={240}
          interactive
          testID="directions-venue-preview"
        />
        <View style={styles.venueCopy}>
          <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
            {activity.venueName}
          </Text>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {activity.venueAddress}
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {activity.neighborhood.name}, Pune
          </Text>
        </View>
        <View
          style={[
            styles.gateCard,
            { backgroundColor: colors.secondaryContainer, borderRadius: radii.xl },
          ]}
        >
          <View style={styles.gateHeading}>
            <AppIcon name="lock" size={18} color={colors.onSecondaryContainer} />
            <Text
              style={[
                getTextStyle('label-lg', fontsLoaded),
                { color: colors.onSecondaryContainer },
              ]}
            >
              Meetup point
            </Text>
          </View>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
            {activity.meetingPointInstructions ||
              'No specific gate instructions were added. Meet at the public venue entrance.'}
          </Text>
        </View>
        <Button
          label="Copy address and meetup point"
          variant="secondary"
          iconName="check"
          fullWidth
          onPress={() => void copyAddress()}
        />
        <Button
          label={Platform.OS === 'ios' ? 'Open in Apple Maps' : 'Open in Google Maps'}
          iconName="directions"
          fullWidth
          onPress={() => void openExternalMaps()}
        />
        <Text
          style={[
            getTextStyle('body-sm', fontsLoaded),
            styles.privacyNote,
            { color: colors.onSurfaceVariant },
          ]}
        >
          These meetup details are visible only to the host and confirmed participants.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, padding: 16, gap: 16 },
  header: {
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: { flex: 1 },
  headerSpacer: { width: 36 },
  body: { paddingHorizontal: 18, paddingTop: 12, gap: 18 },
  venueCopy: { gap: 5 },
  gateCard: { padding: 16, gap: 10 },
  gateHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  privacyNote: { textAlign: 'center', paddingHorizontal: 14 },
});
