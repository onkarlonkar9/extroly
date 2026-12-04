import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import type { SpontaneousMoodTag } from '@extroly/contracts';
import {
  useActivateSpontaneousMutation,
  useConnectSpontaneousMutation,
  useDeactivateSpontaneousMutation,
  useSpontaneousFeedQuery,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  Button,
  EmptyState,
  FilterChip,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
  type AppIconName,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const MOOD_OPTIONS: Array<{ tag: SpontaneousMoodTag; label: string; icon: AppIconName }> = [
  { tag: 'coffee', label: 'Coffee', icon: 'local_cafe' },
  { tag: 'walk', label: 'Walk', icon: 'forest' },
  { tag: 'badminton', label: 'Badminton', icon: 'sports_tennis' },
  { tag: 'board_games', label: 'Board Games', icon: 'groups' },
  { tag: 'coworking', label: 'Co-work', icon: 'laptop_mac' },
  { tag: 'chill', label: 'Hangout', icon: 'self_improvement' },
];

const DURATIONS = [60, 90, 120, 180] as const;

export default function SpontaneousModeScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const [filterMood, setFilterMood] = useState<SpontaneousMoodTag | undefined>();
  const feedQuery = useSpontaneousFeedQuery(filterMood ? { moodTag: filterMood } : undefined);
  const activateMutation = useActivateSpontaneousMutation();
  const deactivateMutation = useDeactivateSpontaneousMutation();
  const connectMutation = useConnectSpontaneousMutation();

  const [mood, setMood] = useState<SpontaneousMoodTag>('coffee');
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [note, setNote] = useState('');

  const mine = feedQuery.data?.mine ?? null;
  const items = feedQuery.data?.items ?? [];

  const goLive = async () => {
    try {
      // Get user's current location
      let lat: number | undefined;
      let lng: number | undefined;
      
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          lat = location.coords.latitude;
          lng = location.coords.longitude;
        }
      } catch (locationError) {
        // Location permission denied or unavailable - will fallback to neighborhood centroid
        console.log('Location not available, using neighborhood fallback');
      }

      await activateMutation.mutateAsync({
        moodTag: mood,
        durationMinutes,
        note: note.trim() || undefined,
        lat,
        lng,
      });
      showToast({ message: "You're live in I'm Free! Neighbors nearby can say hi." });
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message || 'Could not turn on spontaneous availability right now.';
      showToast({ message });
      console.error('Spontaneous activation error:', error);
    }
  };

  const turnOff = async () => {
    try {
      await deactivateMutation.mutateAsync();
      showToast({ message: 'Spontaneous signal turned off.' });
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message || 'Could not turn off availability.';
      showToast({ message });
      console.error('Spontaneous deactivation error:', error);
    }
  };

  const sayHi = async (availabilityId: string) => {
    try {
      const result = await connectMutation.mutateAsync(availabilityId);
      router.push(`/chat/${result.conversationId}` as Href);
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message || 'Could not start a chat right now.';
      showToast({ message });
      console.error('Spontaneous connect error:', error);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-spontaneous">
      <TopAppHeader
        variant="stickyBar"
        title="I'm Free Now"
        onBackPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)' as Href);
          }
        }}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={
          <RefreshControl
            refreshing={feedQuery.isRefetching}
            onRefresh={() => void feedQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: mine ? colors.primaryContainer : colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.boltBadge, { backgroundColor: colors.primaryContainer, borderRadius: radii.full }]}>
              <AppIcon name="bolt" size={18} color={colors.onPrimary} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                {mine ? 'Your live availability is active' : 'Share when you’re free nearby'}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                {mine
                  ? `${mine.moodTag.replace('_', ' ')} · ${mine.neighborhoodName} · ${mine.durationMinutes}m`
                  : 'Let nearby Pune members invite you for spontaneous coffee or walks.'}
              </Text>
            </View>
            {mine ? <PillBadge label="Live" tone="success" /> : null}
          </View>

          {mine ? (
            <View style={styles.liveActions}>
              {mine.note ? (
                <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                  “{mine.note}”
                </Text>
              ) : null}
              <Button
                label="Turn off my signal"
                variant="secondary"
                loading={deactivateMutation.isPending}
                onPress={() => void turnOff()}
                testID="spontaneous-turn-off"
              />
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.chipsWrap}>
                {MOOD_OPTIONS.map((item) => (
                  <FilterChip
                    key={item.tag}
                    label={item.label}
                    iconName={item.icon}
                    selected={mood === item.tag}
                    onPress={() => setMood(item.tag)}
                  />
                ))}
              </View>
              <View style={styles.chipsWrap}>
                {DURATIONS.map((mins) => (
                  <FilterChip
                    key={mins}
                    label={`${mins / 60 >= 1 ? `${mins / 60}h` : `${mins}m`}`}
                    selected={durationMinutes === mins}
                    onPress={() => setDurationMinutes(mins)}
                  />
                ))}
              </View>
              <TextInputField
                label="Quick note (optional)"
                placeholder="e.g. Grabbing filter coffee near FC Road"
                value={note}
                onChangeText={setNote}
                maxLength={280}
                testID="spontaneous-note"
              />
              <Button
                label="Go live now"
                iconName="bolt"
                loading={activateMutation.isPending}
                onPress={() => void goLive()}
                testID="spontaneous-go-live"
              />
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Free nearby right now ({items.length})
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <FilterChip
            label="All moods"
            selected={!filterMood}
            onPress={() => setFilterMood(undefined)}
          />
          {MOOD_OPTIONS.map((item) => (
            <FilterChip
              key={item.tag}
              label={item.label}
              selected={filterMood === item.tag}
              onPress={() => setFilterMood(filterMood === item.tag ? undefined : item.tag)}
            />
          ))}
        </ScrollView>

        {feedQuery.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No one else is live right now"
            message="Turn on your availability above or start a quick plan today!"
            iconName="bolt"
            primaryActionLabel="Explore Today's Plans"
            onPrimaryAction={() => router.navigate('/(tabs)/explore')}
          />
        ) : (
          <View style={styles.list}>
            {items.map((person) => (
              <View
                key={person.id}
                style={[
                  styles.personCard,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.xl,
                  },
                ]}
              >
                <Pressable
                  onPress={() => router.push(`/people/${person.userId}` as Href)}
                  style={styles.personTop}
                >
                  <Avatar name={person.displayName} uri={person.avatarUrl} size={48} />
                  <View style={styles.personCopy}>
                    <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                      {person.displayName}
                    </Text>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {person.neighborhoodName} · Free for {person.durationMinutes}m
                    </Text>
                  </View>
                  <PillBadge label={person.moodTag.replace('_', ' ')} tone="secondary" />
                </Pressable>
                {person.note ? (
                  <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurface }]}>
                    {person.note}
                  </Text>
                ) : null}
                <Button
                  label="Say hi in chat"
                  iconName="chat_bubble_outline"
                  compact
                  variant="secondary"
                  loading={connectMutation.isPending}
                  onPress={() => void sayHi(person.id)}
                  testID={`spontaneous-connect-${person.id}`}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 16, borderWidth: 1, gap: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  boltBadge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  form: { gap: 12 },
  liveActions: { gap: 12 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsRow: { gap: 8 },
  sectionHeader: { marginTop: 4 },
  list: { gap: 12 },
  personCard: { padding: 16, borderWidth: 1, gap: 10 },
  personTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personCopy: { flex: 1, gap: 2 },
});
