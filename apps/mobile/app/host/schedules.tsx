import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMyActivitiesQuery } from '../../src/features/activities/hooks/useActivityDetail';
import {
  useCreateExperienceSessionMutation,
  useExperienceSessionsQuery,
} from '../../src/features/social/hooks/usePhase23';
import {
  BottomSheet,
  Button,
  EmptyState,
  FilterChip,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const BATCH_OFFSETS = [
  { key: 'sat_morning', label: '+2 Days · 9:00 AM', days: 2, hour: 9 },
  { key: 'sun_evening', label: '+4 Days · 5:00 PM', days: 4, hour: 17 },
  { key: 'next_weekend', label: '+7 Days · 10:00 AM', days: 7, hour: 10 },
  { key: 'twoweek', label: '+14 Days · 4:00 PM', days: 14, hour: 16 },
] as const;

function buildBatchTimes(days: number, hour: number, durationMins: number) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, 0, 0, 0);
  if (start.getTime() < now.getTime() + 60 * 60 * 1000) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + durationMins * 60 * 1000);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
}

function formatSlotDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export default function HostSchedulesScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const myCreated = useMyActivitiesQuery('created');
  const allHosted = useMemo(
    () => (myCreated.data?.pages ?? []).flatMap((p) => p.items),
    [myCreated.data],
  );
  const paidHosted = useMemo(
    () => allHosted.filter((item) => item.costType === 'PAID_EXPERIENCE'),
    [allHosted],
  );
  const visibleExperiences = paidHosted.length > 0 ? paidHosted : allHosted;

  const [selectedActivityId, setSelectedActivityId] = useState('');
  const activeActivityId = selectedActivityId || visibleExperiences[0]?.id || '';
  const selectedActivity = useMemo(
    () => visibleExperiences.find((item) => item.id === activeActivityId) ?? null,
    [visibleExperiences, activeActivityId],
  );

  const sessionsQuery = useExperienceSessionsQuery(activeActivityId);
  const createSession = useCreateExperienceSessionMutation(activeActivityId);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [batchTitle, setBatchTitle] = useState('Weekend Batch');
  const [slotKey, setSlotKey] = useState<(typeof BATCH_OFFSETS)[number]['key']>('sat_morning');
  const [capacityText, setCapacityText] = useState('12');
  const [priceText, setPriceText] = useState('499');

  useEffect(() => {
    if (selectedActivity) {
      setCapacityText(String(selectedActivity.maxParticipants));
      if (selectedActivity.costAmountInr) {
        setPriceText(String(selectedActivity.costAmountInr));
      }
    }
  }, [selectedActivity]);

  const handleAddSession = async () => {
    if (!activeActivityId) return;
    const capacity = Number.parseInt(capacityText.replace(/[^0-9]/g, ''), 10) || 10;
    const priceInr = Number.parseInt(priceText.replace(/[^0-9]/g, ''), 10) || 0;
    const preset = BATCH_OFFSETS.find((b) => b.key === slotKey) ?? BATCH_OFFSETS[0];
    const { startTime, endTime } = buildBatchTimes(preset.days, preset.hour, 120);

    try {
      await createSession.mutateAsync({
        title: batchTitle.trim() || 'Upcoming Session',
        startTime,
        endTime,
        capacity: Math.min(50, Math.max(2, capacity)),
        priceInr,
      });
      setSheetVisible(false);
      showToast({ message: 'New experience batch added!' });
    } catch {
      showToast({ message: 'Could not add session slot right now.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-host-schedules">
      <TopAppHeader
        variant="stickyBar"
        title="Manage Schedules"
        onBackPress={() => router.back()}
        rightSlot={
          activeActivityId ? (
            <Button
              label="New Batch"
              iconName="add"
              compact
              onPress={() => setSheetVisible(true)}
              testID="host-schedule-add-btn"
            />
          ) : null
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {myCreated.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : visibleExperiences.length === 0 ? (
          <EmptyState
            title="No hosted experiences yet"
            message="Create a curated paid experience first to add recurring weekend batches."
            iconName="event_available"
            primaryActionLabel="Create Paid Experience"
            onPrimaryAction={() => router.push('/host/experiences/create' as Href)}
          />
        ) : (
          <>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Select Hosted Experience
              </Text>
              <View style={styles.chipWrap}>
                {visibleExperiences.map((exp) => (
                  <FilterChip
                    key={exp.id}
                    label={exp.title}
                    selected={exp.id === activeActivityId}
                    onPress={() => setSelectedActivityId(exp.id)}
                  />
                ))}
              </View>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.headerRow}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Upcoming Time Slots ({sessionsQuery.data?.length ?? 0})
                </Text>
                {selectedActivity ? (
                  <Pressable onPress={() => router.push(`/host/guests/${selectedActivity.id}` as Href)}>
                    <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                      Guest List →
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {sessionsQuery.isLoading ? (
                <SkeletonLoader variant="listRow" count={2} />
              ) : (sessionsQuery.data ?? []).length === 0 ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Add your first date/time batch so guests can pick from multiple upcoming sessions.
                </Text>
              ) : (
                (sessionsQuery.data ?? []).map((sess) => (
                  <View
                    key={sess.id}
                    style={[
                      styles.sessionRow,
                      {
                        backgroundColor: colors.surfaceContainerLow,
                        borderRadius: radii.lg,
                      },
                    ]}
                  >
                    <View style={styles.sessionCopy}>
                      <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                        {sess.title}
                      </Text>
                      <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                        {formatSlotDate(sess.startTime)} · ₹{sess.priceInr} · {sess.bookedCount}/{sess.capacity} booked
                      </Text>
                    </View>
                    <PillBadge
                      label={sess.status}
                      tone={sess.status === 'SCHEDULED' ? 'success' : 'neutral'}
                    />
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Add Experience Batch"
      >
        <View style={styles.sheetForm}>
          <TextInputField
            label="Session title"
            placeholder="Sunday Golden Hour Batch"
            value={batchTitle}
            onChangeText={setBatchTitle}
            maxLength={60}
          />
          <View style={styles.chipWrap}>
            {BATCH_OFFSETS.map((b) => (
              <FilterChip
                key={b.key}
                label={b.label}
                selected={slotKey === b.key}
                onPress={() => setSlotKey(b.key)}
              />
            ))}
          </View>
          <View style={styles.twoCol}>
            <View style={styles.flex1}>
              <TextInputField
                label="Seats"
                value={capacityText}
                onChangeText={setCapacityText}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.flex1}>
              <TextInputField
                label="Price (INR)"
                value={priceText}
                onChangeText={setPriceText}
                keyboardType="numeric"
              />
            </View>
          </View>
          <Button
            label="Publish Batch Slot"
            fullWidth
            loading={createSession.isPending}
            onPress={() => void handleAddSession()}
            testID="host-schedule-submit"
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  sessionCopy: { flex: 1, gap: 2 },
  sheetForm: { gap: 12, paddingBottom: 14 },
  twoCol: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
});
