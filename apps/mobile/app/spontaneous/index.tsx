import React, { useEffect, useState } from 'react';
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

const DURATIONS = [
  { mins: 30, label: '30m · Quick meet' },
  { mins: 60, label: '1h · Casual catch-up' },
  { mins: 90, label: '1.5h · Coffee / walk' },
  { mins: 120, label: '2h · Open hangout' },
  { mins: 180, label: '3h · Afternoon free' },
] as const;

type WizardStep = 1 | 2 | 3;

function remainingMinutes(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 60_000));
}

function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const record = error as { response?: { data?: { message?: unknown } }; message?: unknown };
    if (typeof record.response?.data?.message === 'string') return record.response.data.message;
    if (typeof record.message === 'string') return record.message;
  }
  return fallback;
}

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

  const [step, setStep] = useState<WizardStep>(1);
  const [mood, setMood] = useState<SpontaneousMoodTag>('coffee');
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [note, setNote] = useState('');
  const [shareZoneOnly, setShareZoneOnly] = useState(true);
  const [allowNeighborChats, setAllowNeighborChats] = useState(true);
  const [hadLiveSignal, setHadLiveSignal] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  const mine = feedQuery.data?.mine ?? null;
  const items = feedQuery.data?.items ?? [];
  const minsRemaining = mine ? remainingMinutes(mine.expiresAt) : 0;
  const showExpiredState = hadLiveSignal && !mine;

  useEffect(() => {
    if (mine) setHadLiveSignal(true);
  }, [mine]);

  useEffect(() => {
    if (!mine) return undefined;
    const timer = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [mine]);

  const goLive = async () => {
    if (!allowNeighborChats) {
      showToast({ message: 'Enable nearby neighbor messages to go live.' });
      return;
    }
    try {
      let lat: number | undefined;
      let lng: number | undefined;

      if (!shareZoneOnly) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const location = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            lat = location.coords.latitude;
            lng = location.coords.longitude;
          }
        } catch {
          // Neighborhood centroid fallback used automatically.
        }
      }

      await activateMutation.mutateAsync({
        moodTag: mood,
        durationMinutes,
        note: note.trim() || undefined,
        lat,
        lng,
      });
      setStep(1);
      showToast({ message: "You're live in I'm Free! Neighbors nearby can say hi." });
    } catch (error: unknown) {
      const message = extractApiErrorMessage(
        error,
        'Could not turn on spontaneous availability right now.',
      );
      showToast({ message });
    }
  };

  const turnOff = async () => {
    try {
      await deactivateMutation.mutateAsync();
      setHadLiveSignal(false);
      showToast({ message: 'Spontaneous signal turned off.' });
    } catch (error: unknown) {
      showToast({ message: extractApiErrorMessage(error, 'Could not turn off availability.') });
    }
  };

  const sayHi = async (availabilityId: string) => {
    try {
      const result = await connectMutation.mutateAsync(availabilityId);
      router.push(`/chat/${result.conversationId}` as Href);
    } catch (error: unknown) {
      showToast({ message: extractApiErrorMessage(error, 'Could not start a chat right now.') });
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
        rightSlot={
          <Button
            label="Quick plan"
            iconName="add"
            variant="secondary"
            compact
            onPress={() => router.push('/spontaneous/quick-plan' as Href)}
            testID="spontaneous-quick-plan-btn"
          />
        }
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
        {showExpiredState ? (
          <View
            style={[
              styles.expiredCard,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
            testID="spontaneous-expired-card"
          >
            <AppIcon name="timer_off" size={24} color={colors.secondary} />
            <View style={styles.headerCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Your previous live window ended
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Still free for coffee or a walk nearby? Re-activate your signal or host a quick plan.
              </Text>
            </View>
            <Button
              label="Dismiss"
              variant="tertiary"
              compact
              onPress={() => setHadLiveSignal(false)}
            />
          </View>
        ) : null}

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
            <View
              style={[
                styles.boltBadge,
                { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
              ]}
            >
              <AppIcon name="bolt" size={18} color={colors.onPrimary} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                {mine
                  ? 'Your live availability is active'
                  : step === 1
                    ? 'Step 1 · Choose mood'
                    : step === 2
                      ? 'Step 2 · Choose time'
                      : 'Step 3 · Privacy check'}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                {mine
                  ? `${mine.moodTag.replace('_', ' ')} · ${mine.neighborhoodName} · ${Math.max(1, minsRemaining)}m left`
                  : step === 1
                    ? 'Pick what kind of spontaneous hangout sounds good.'
                    : step === 2
                      ? 'Set how long neighbors can see you are free.'
                      : 'Review how your neighborhood and signal appear to others.'}
              </Text>
            </View>
            {mine ? (
              <PillBadge label={`Live · ${Math.max(1, minsRemaining)}m`} tone="success" />
            ) : (
              <PillBadge label={`${step}/3`} tone="secondary" />
            )}
          </View>

          {mine ? (
            <View style={styles.liveActions} key={nowTick}>
              {mine.note ? (
                <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                  “{mine.note}”
                </Text>
              ) : null}
              <View style={styles.wizardButtons}>
                <Button
                  label="Turn off signal"
                  variant="secondary"
                  loading={deactivateMutation.isPending}
                  onPress={() => void turnOff()}
                  style={styles.flexBtn}
                  testID="spontaneous-turn-off"
                />
                <Button
                  label="Start Quick Plan"
                  iconName="bolt"
                  onPress={() => router.push('/spontaneous/quick-plan' as Href)}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          ) : step === 1 ? (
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
              <TextInputField
                label="Quick note (optional)"
                placeholder="e.g. Grabbing filter coffee near FC Road"
                value={note}
                onChangeText={setNote}
                maxLength={280}
                testID="spontaneous-note"
              />
              <Button
                label="Continue to time"
                iconName="arrow_forward"
                onPress={() => setStep(2)}
                testID="spontaneous-step1-next"
              />
            </View>
          ) : step === 2 ? (
            <View style={styles.form}>
              <View style={styles.durationList}>
                {DURATIONS.map((opt) => {
                  const selected = durationMinutes === opt.mins;
                  return (
                    <Pressable
                      key={opt.mins}
                      onPress={() => setDurationMinutes(opt.mins)}
                      style={[
                        styles.durationRow,
                        {
                          borderColor: selected ? colors.primary : colors.outlineVariant,
                          backgroundColor: selected
                            ? colors.secondaryContainer
                            : colors.surfaceContainerLow,
                          borderRadius: radii.lg,
                        },
                      ]}
                    >
                      <AppIcon
                        name="schedule"
                        size={18}
                        color={selected ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                      />
                      <Text
                        style={[
                          getTextStyle('title-sm', fontsLoaded),
                          {
                            color: selected ? colors.onSecondaryContainer : colors.onSurface,
                            flex: 1,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {selected ? (
                        <AppIcon name="check_circle" size={18} color={colors.primary} filled />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.wizardButtons}>
                <Button
                  label="Back"
                  variant="secondary"
                  onPress={() => setStep(1)}
                  style={styles.flexBtn}
                />
                <Button
                  label="Privacy check"
                  iconName="arrow_forward"
                  onPress={() => setStep(3)}
                  style={styles.flexBtn}
                  testID="spontaneous-step2-next"
                />
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: shareZoneOnly }}
                onPress={() => setShareZoneOnly((v) => !v)}
                style={[
                  styles.privacyRow,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <AppIcon
                  name={shareZoneOnly ? 'check_circle' : 'shield_lock'}
                  size={20}
                  color={colors.primary}
                  filled={shareZoneOnly}
                />
                <View style={styles.headerCopy}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    Show neighborhood area only
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    Never share exact GPS coordinates; only Pune neighborhood centroid is used.
                  </Text>
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: allowNeighborChats }}
                onPress={() => setAllowNeighborChats((v) => !v)}
                style={[
                  styles.privacyRow,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <AppIcon
                  name={allowNeighborChats ? 'check_circle' : 'chat'}
                  size={20}
                  color={colors.primary}
                  filled={allowNeighborChats}
                />
                <View style={styles.headerCopy}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    Allow verified neighbors to say hi
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    You can turn off your signal at any moment in one tap.
                  </Text>
                </View>
              </Pressable>

              <View style={styles.wizardButtons}>
                <Button
                  label="Back"
                  variant="secondary"
                  onPress={() => setStep(2)}
                  style={styles.flexBtn}
                />
                <Button
                  label="Go live now"
                  iconName="bolt"
                  loading={activateMutation.isPending}
                  onPress={() => void goLive()}
                  style={styles.flexBtn}
                  testID="spontaneous-go-live"
                />
              </View>
            </View>
          )}
        </View>

        <View
          style={[
            styles.quickBanner,
            {
              backgroundColor: colors.secondaryContainer,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.headerCopy}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}>
              Prefer a small meetup right now?
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}>
              Launch a spontaneous 2-hour Pune hangout at a public cafe or park.
            </Text>
          </View>
          <Button
            label="Quick Plan"
            variant="secondary"
            compact
            onPress={() => router.push('/spontaneous/quick-plan' as Href)}
          />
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
                    <Text
                      style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                    >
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
                  label="Say Hi & Start Plan"
                  variant="secondary"
                  iconName="chat"
                  loading={connectMutation.isPending && connectMutation.variables === person.id}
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
  expiredCard: {
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  card: { padding: 16, borderWidth: 1, gap: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  boltBadge: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  liveActions: { gap: 10 },
  form: { gap: 12 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationList: { gap: 8 },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 12,
  },
  wizardButtons: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
  quickBanner: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionHeader: { marginTop: 4 },
  chipsRow: { gap: 8 },
  list: { gap: 12 },
  personCard: { padding: 16, borderWidth: 1, gap: 10 },
  personTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personCopy: { flex: 1, minWidth: 0, gap: 2 },
});
