import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RefundPolicy } from '@extroly/contracts';
import { usePublishActivityMutation } from '../../../src/features/activities/hooks/useActivityDetail';
import { useNeighborhoodsQuery } from '../../../src/features/auth/hooks/useAuthMutations';
import { useHomeFeed } from '../../../src/features/home/hooks/useHomeFeed';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import { pickAndUploadImage } from '../../../src/shared/utils/mediaUpload';
import {
  AppIcon,
  Button,
  FilterChip,
  PillBadge,
  TextInputField,
  TopAppHeader,
} from '../../../src/shared/components';
import { isApiClientError } from '../../../src/shared/api/types';
import { resolveCategoryIconName } from '../../../src/shared/models/categories';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

const PRICE_PRESETS = [299, 499, 799, 999] as const;

const REFUND_OPTIONS: Array<{ value: RefundPolicy; label: string; hint: string }> = [
  { value: 'FLEXIBLE_24H', label: 'Flexible 24h', hint: 'Full refund up to 24h prior' },
  { value: 'MODERATE_12H', label: 'Moderate 12h', hint: 'Full refund up to 12h prior' },
  { value: 'STRICT', label: 'Strict (50%)', hint: '50% refund prior to start' },
  { value: 'NONE', label: 'No Refunds', hint: 'Final ticket sale' },
];

const SCHEDULE_PRESETS = [
  { key: 'tomorrow_8am', label: 'Tomorrow 8:00 AM', daysOffset: 1, hour: 8 },
  { key: 'day2_6pm', label: 'In 2 Days · 6:00 PM', daysOffset: 2, hour: 18 },
  { key: 'day5_10am', label: 'In 5 Days · 10:00 AM', daysOffset: 5, hour: 10 },
  { key: 'day7_4pm', label: 'Next Week · 4:00 PM', daysOffset: 7, hour: 16 },
] as const;

const DURATION_OPTIONS = [
  { mins: 90, label: '1.5 hours' },
  { mins: 120, label: '2 hours' },
  { mins: 180, label: '3 hours' },
] as const;

function buildSlotIso(daysOffset: number, hour: number, durationMins: number) {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysOffset,
    hour,
    0,
    0,
    0,
  );
  if (start.getTime() < now.getTime() + 60 * 60 * 1000) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + durationMins * 60 * 1000);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
}

function makeIdempotencyKey(): string {
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function HostCreateExperienceScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const profile = useOwnProfileQuery();
  const home = useHomeFeed(profile.data?.neighborhood?.id, profile.data?.discoveryRadiusKm);
  const neighborhoods = useNeighborhoodsQuery();
  const publish = usePublishActivityMutation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [priceInrText, setPriceInrText] = useState('499');
  const [maxParticipants, setMaxParticipants] = useState(12);
  const [refundPolicy, setRefundPolicy] = useState<RefundPolicy>('FLEXIBLE_24H');
  const [scheduleKey, setScheduleKey] = useState<(typeof SCHEDULE_PRESETS)[number]['key']>('day2_6pm');
  const [durationMins, setDurationMins] = useState(120);
  const [publicConfirmed, setPublicConfirmed] = useState(true);
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const categories = home.data?.categories ?? [];
  const neighborhoodList = neighborhoods.data ?? [];
  const activeCategoryId = categoryId || categories[0]?.id || '';
  const activeNeighborhoodId =
    neighborhoodId || profile.data?.neighborhood?.id || neighborhoodList[0]?.id || '';

  const selectedNeighborhood = useMemo(
    () => neighborhoodList.find((item) => item.id === activeNeighborhoodId) ?? null,
    [neighborhoodList, activeNeighborhoodId],
  );

  const parsedPrice = Number.parseInt(priceInrText.replace(/[^0-9]/g, ''), 10) || 0;
  const hostPayoutPerSeat = Math.round(parsedPrice * 0.95);
  const schedulePreset =
    SCHEDULE_PRESETS.find((item) => item.key === scheduleKey) ?? SCHEDULE_PRESETS[1];

  const handleUploadCover = async () => {
    setUploadingCover(true);
    try {
      const uploaded = await pickAndUploadImage({
        purpose: 'ACTIVITY_COVER',
        maxDimension: 1280,
      });
      if (uploaded) {
        setCoverAssetId(uploaded.assetId);
        setCoverPreviewUrl(uploaded.publicUrl);
        showToast({ message: 'Experience cover uploaded.' });
      }
    } catch {
      showToast({ message: 'Could not upload cover image right now.' });
    } finally {
      setUploadingCover(false);
    }
  };

  const handlePublish = async () => {
    if (title.trim().length < 5) {
      showToast({ message: 'Enter an experience title (at least 5 characters).' });
      return;
    }
    if (description.trim().length < 20) {
      showToast({ message: 'Add at least 20 characters describing the experience.' });
      return;
    }
    if (!activeCategoryId || !selectedNeighborhood) {
      showToast({ message: 'Select a category and Pune neighborhood.' });
      return;
    }
    if (venueName.trim().length < 3 || venueAddress.trim().length < 5) {
      showToast({ message: 'Enter a valid public Pune venue name and address.' });
      return;
    }
    if (parsedPrice < 1 || parsedPrice > 10_000) {
      showToast({ message: 'Ticket price must be between ₹1 and ₹10,000.' });
      return;
    }
    if (!publicConfirmed) {
      showToast({ message: 'Confirm that this session takes place at a public venue.' });
      return;
    }

    const { startTime, endTime } = buildSlotIso(
      schedulePreset.daysOffset,
      schedulePreset.hour,
      durationMins,
    );

    try {
      const created = await publish.mutateAsync({
        idempotencyKey: makeIdempotencyKey(),
        input: {
          status: 'PUBLISHED',
          title: title.trim(),
          categoryId: activeCategoryId,
          description: description.trim(),
          joinRule: 'OPEN',
          startTime,
          endTime,
          neighborhoodId: selectedNeighborhood.id,
          venueName: venueName.trim(),
          venueAddress: venueAddress.trim(),
          lat: selectedNeighborhood.centroidLat,
          lng: selectedNeighborhood.centroidLng,
          meetingPointInstructions: meetingPoint.trim() || undefined,
          isPublicVenueConfirmed: true,
          maxParticipants,
          skillLevel: 'ALL_LEVELS',
          costType: 'PAID_EXPERIENCE',
          costAmountInr: parsedPrice,
          costNote: `Curated ticket ₹${parsedPrice} per guest`,
          isPaidExperience: true,
          refundPolicy,
          vibeTags: ['beginner_friendly'],
          coverAssetId: coverAssetId ?? undefined,
          visibility: 'PUBLIC',
          waitlistEnabled: true,
        },
      });
      showToast({ message: 'Paid experience published to Pune Studio!' });
      router.replace(`/experiences/${created.id}` as Href);
    } catch (error) {
      const msg = isApiClientError(error)
        ? error.message
        : 'Could not publish experience. Verify public venue & fields.';
      showToast({ message: msg });
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-host-create-experience"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Host Paid Experience"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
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
          <View style={styles.rowBetween}>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              Experience Cover
            </Text>
            <PillBadge label="Curated Paid Host" tone="secondary" iconName="verified" />
          </View>
          {coverPreviewUrl ? (
            <Image
              source={{ uri: coverPreviewUrl }}
              style={[styles.coverImage, { borderRadius: radii.lg }]}
              resizeMode="cover"
            />
          ) : null}
          <Button
            label={coverPreviewUrl ? 'Change Cover Photo' : 'Upload Cover Photo'}
            iconName="add_a_photo"
            variant="secondary"
            loading={uploadingCover}
            onPress={() => void handleUploadCover()}
            testID="host-exp-upload-cover"
          />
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
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Basics & Category
          </Text>
          <TextInputField
            label="Experience title"
            placeholder="Morning Pour-Over Coffee & Sketch Walk"
            value={title}
            onChangeText={setTitle}
            maxLength={70}
            testID="host-exp-title"
          />
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Category
          </Text>
          <View style={styles.chipWrap}>
            {categories.map((cat) => (
              <FilterChip
                key={cat.id}
                label={cat.name}
                iconName={resolveCategoryIconName(cat.slug, cat.iconName)}
                selected={activeCategoryId === cat.id}
                onPress={() => setCategoryId(cat.id)}
              />
            ))}
          </View>
          <TextInputField
            label="What guests will experience"
            placeholder="Guided specialty coffee tasting and courtyard sketching session with materials included..."
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={800}
            testID="host-exp-description"
          />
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
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Ticketing, Capacity & Refund Policy
          </Text>
          <View style={styles.chipWrap}>
            {PRICE_PRESETS.map((amt) => (
              <FilterChip
                key={amt}
                label={`₹${amt}`}
                selected={parsedPrice === amt}
                onPress={() => setPriceInrText(String(amt))}
              />
            ))}
          </View>
          <TextInputField
            label="Ticket price per seat (INR)"
            placeholder="499"
            value={priceInrText}
            onChangeText={setPriceInrText}
            keyboardType="numeric"
            testID="host-exp-price"
          />
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.primary }]}>
            Host receives ₹{hostPayoutPerSeat}/seat (after 5% EXTROLY platform fee)
          </Text>

          <View style={styles.rowBetween}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Seats per session
            </Text>
            <View style={styles.stepper}>
              <Button
                label="−"
                variant="secondary"
                compact
                onPress={() => setMaxParticipants((c) => Math.max(2, c - 1))}
              />
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                {maxParticipants}
              </Text>
              <Button
                label="+"
                variant="secondary"
                compact
                onPress={() => setMaxParticipants((c) => Math.min(30, c + 1))}
              />
            </View>
          </View>

          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Cancellation & refund policy
          </Text>
          <View style={styles.chipWrap}>
            {REFUND_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                selected={refundPolicy === opt.value}
                onPress={() => setRefundPolicy(opt.value)}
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
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            First Session Slot & Public Venue
          </Text>
          <View style={styles.chipWrap}>
            {SCHEDULE_PRESETS.map((slot) => (
              <FilterChip
                key={slot.key}
                label={slot.label}
                selected={scheduleKey === slot.key}
                onPress={() => setScheduleKey(slot.key)}
              />
            ))}
          </View>
          <View style={styles.chipWrap}>
            {DURATION_OPTIONS.map((dur) => (
              <FilterChip
                key={dur.mins}
                label={dur.label}
                selected={durationMins === dur.mins}
                onPress={() => setDurationMins(dur.mins)}
              />
            ))}
          </View>

          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Pune Neighborhood
          </Text>
          <View style={styles.chipWrap}>
            {neighborhoodList.slice(0, 8).map((n) => (
              <FilterChip
                key={n.id}
                label={n.name}
                selected={activeNeighborhoodId === n.id}
                onPress={() => setNeighborhoodId(n.id)}
              />
            ))}
          </View>

          <TextInputField
            label="Public venue name"
            placeholder="Third Wave Coffee, Koregaon Park"
            value={venueName}
            onChangeText={setVenueName}
            testID="host-exp-venue-name"
          />
          <TextInputField
            label="Venue street address"
            placeholder="Lane 7, Koregaon Park, Pune 411001"
            value={venueAddress}
            onChangeText={setVenueAddress}
            testID="host-exp-venue-address"
          />
          <TextInputField
            label="Meeting instructions (optional)"
            placeholder="Outdoor courtyard table near the espresso bar"
            value={meetingPoint}
            onChangeText={setMeetingPoint}
          />

          <Pressable
            onPress={() => setPublicConfirmed((prev) => !prev)}
            style={styles.confirmRow}
          >
            <AppIcon
              name={publicConfirmed ? 'check_circle' : 'info'}
              size={22}
              color={publicConfirmed ? colors.primary : colors.onSurfaceVariant}
            />
            <Text style={[getTextStyle('body-sm', fontsLoaded), styles.flex1, { color: colors.onSurface }]}>
              I confirm this hosted experience meets exclusively in a verified public venue.
            </Text>
          </Pressable>
        </View>

        <Button
          label="Publish Paid Experience"
          iconName="verified"
          fullWidth
          loading={publish.isPending}
          onPress={() => void handlePublish()}
          testID="host-exp-publish"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  coverImage: { width: '100%', height: 170 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 },
  flex1: { flex: 1 },
});
