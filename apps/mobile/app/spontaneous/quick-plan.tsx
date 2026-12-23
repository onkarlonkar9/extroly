import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import { activitiesApi } from '../../src/features/activities/api/activitiesApi';
import { createActivityShareMessage } from '../../src/features/activities/activitySharing';
import { useCreateInviteMutation } from '../../src/features/social/hooks/usePhase23';
import { useHomeFeed } from '../../src/features/home/hooks/useHomeFeed';
import {
  AppIcon,
  Button,
  FilterChip,
  PillBadge,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { createRequestId } from '../../src/shared/api/client';
import { isApiClientError } from '../../src/shared/api/types';
import { resolveCategoryIconName } from '../../src/shared/models/categories';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type QuickTimePreset = '45m' | '90m' | 'tonight';

function computeQuickWindow(preset: QuickTimePreset): { startIso: string; endIso: string; label: string } {
  const now = new Date();
  let start = new Date(now.getTime() + 45 * 60_000);
  let label = 'In 45 mins · 2 hours';

  if (preset === '90m') {
    start = new Date(now.getTime() + 90 * 60_000);
    label = 'In 1.5 hours · 2 hours';
  } else if (preset === 'tonight') {
    const tonight = new Date(now);
    tonight.setHours(19, 30, 0, 0);
    if (tonight.getTime() > now.getTime() + 45 * 60_000) {
      start = tonight;
      label = 'Tonight 7:30 PM · 2 hours';
    } else {
      start = new Date(now.getTime() + 60 * 60_000);
      label = 'In 1 hour · 2 hours';
    }
  }
  const end = new Date(start.getTime() + 2 * 60 * 60_000);
  return { startIso: start.toISOString(), endIso: end.toISOString(), label };
}

export default function QuickPlanScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const userNeighborhoodId = useAuthStore((state) => state.userMeta?.neighborhoodId ?? '');
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const homeFeed = useHomeFeed(userNeighborhoodId || undefined);
  const createActivityShareInvite = useCreateInviteMutation();

  const neighborhoods = neighborhoodsQuery.data ?? [];
  const categories = homeFeed.data?.categories ?? [];

  const [step, setStep] = useState<'compose' | 'preview' | 'published'>('compose');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState(userNeighborhoodId);
  const [venueName, setVenueName] = useState('');
  const [timePreset, setTimePreset] = useState<QuickTimePreset>('45m');
  const [maxParticipants, setMaxParticipants] = useState<number>(4);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [createdActivityId, setCreatedActivityId] = useState<string | null>(null);
  const [createdConversationId, setCreatedConversationId] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0],
    [categories, categoryId],
  );
  const selectedNeighborhood = useMemo(
    () => neighborhoods.find((n) => n.id === neighborhoodId) ?? neighborhoods[0],
    [neighborhoodId, neighborhoods],
  );
  const timeWindow = useMemo(() => computeQuickWindow(timePreset), [timePreset]);

  const validateBeforePreview = () => {
    setErrorMessage('');
    if (title.trim().length < 5) {
      setErrorMessage('Add a quick plan title (at least 5 characters).');
      return;
    }
    if (venueName.trim().length < 3) {
      setErrorMessage('Specify a public cafe, park, or sports venue in Pune.');
      return;
    }
    if (!selectedCategory || !selectedNeighborhood) {
      setErrorMessage('Neighborhoods and categories are still loading.');
      return;
    }
    setStep('preview');
  };

  const publishQuickPlan = async () => {
    if (!selectedCategory || !selectedNeighborhood || submitting) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const desc =
        description.trim().length >= 20
          ? description.trim()
          : `Spontaneous ${selectedCategory.name.toLowerCase()} meetup at ${venueName.trim()} in ${selectedNeighborhood.name}. Small public group hangout — drop a hi in group chat!`;
      const created = await activitiesApi.create(
        {
          status: 'PUBLISHED',
          title: title.trim(),
          categoryId: selectedCategory.id,
          description: desc,
          joinRule: 'OPEN',
          startTime: timeWindow.startIso,
          endTime: timeWindow.endIso,
          neighborhoodId: selectedNeighborhood.id,
          venueName: venueName.trim(),
          venueAddress: `${venueName.trim()}, ${selectedNeighborhood.name}, Pune`,
          lat: selectedNeighborhood.centroidLat,
          lng: selectedNeighborhood.centroidLng,
          meetingPointInstructions: 'Meet near the main public entrance.',
          isPublicVenueConfirmed: true,
          maxParticipants,
          skillLevel: 'ALL_LEVELS',
          costType: 'FREE',
          vibeTags: ['beginner_friendly'],
          visibility: 'PUBLIC',
          waitlistEnabled: true,
        },
        createRequestId(),
      );
      setCreatedActivityId(created.id);
      setCreatedConversationId(created.conversationId);
      setStep('published');
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) ? error.message : 'Could not publish your quick plan right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const shareQuickPlan = async () => {
    if (!createdActivityId) return;
    try {
      const invite = await createActivityShareInvite.mutateAsync({
        inviteType: 'ACTIVITY_INVITE',
        targetActivityId: createdActivityId,
        maxUses: 25,
      });
      await Share.share({
        title: title.trim(),
        message: createActivityShareMessage(
          createdActivityId,
          title,
          selectedNeighborhood?.name ?? 'Pune',
          invite.shareUrl,
        ),
      });
    } catch {
      showToast({ message: 'Could not create an activity invite. Please try again.' });
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="screen-spontaneous-quick-plan"
    >
      <TopAppHeader
        variant="stickyBar"
        title={
          step === 'preview'
            ? 'Preview quick plan'
            : step === 'published'
              ? 'Quick plan live'
              : 'Create quick plan'
        }
        onBackPress={() => {
          if (step === 'preview') setStep('compose');
          else router.back();
        }}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        {step === 'published' ? (
          <View
            style={[
              styles.publishedCard,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
            testID="quick-plan-published-card"
          >
            <View
              style={[
                styles.successCircle,
                { backgroundColor: colors.successContainer, borderRadius: radii.full },
              ]}
            >
              <AppIcon name="check_circle" size={32} color={colors.onSuccessContainer} filled />
            </View>
            <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
              Your quick plan is live!
            </Text>
            <Text
              style={[
                getTextStyle('body-md', fontsLoaded),
                styles.centered,
                { color: colors.onSurfaceVariant },
              ]}
            >
              Neighbors in {selectedNeighborhood?.name ?? 'Pune'} can now discover and join “
              {title.trim()}”.
            </Text>

            <View style={styles.publishedActions}>
              {createdActivityId ? (
                <Button
                  label="View Plan Page"
                  fullWidth
                  onPress={() => router.replace(`/activities/${createdActivityId}` as Href)}
                />
              ) : null}
              {createdConversationId ? (
                <Button
                  label="Open Group Chat"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.replace(`/chat/${createdConversationId}` as Href)}
                />
              ) : null}
              {createdActivityId ? (
                <Button
                  label="Share with Friends"
                  variant="tertiary"
                  iconName="share"
                  fullWidth
                  loading={createActivityShareInvite.isPending}
                  onPress={() => void shareQuickPlan()}
                />
              ) : null}
            </View>
          </View>
        ) : step === 'preview' ? (
          <View style={styles.stack}>
            <View
              style={[
                styles.previewCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
              testID="quick-plan-preview-card"
            >
              <PillBadge label="Quick Plan · Open Join" tone="secondary" iconName="bolt" />
              <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
                {title.trim()}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {selectedCategory?.name ?? 'Social'} · {selectedNeighborhood?.name ?? 'Pune'}
              </Text>
              <View style={styles.previewMeta}>
                <AppIcon name="schedule" size={16} color={colors.primary} />
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {timeWindow.label}
                </Text>
              </View>
              <View style={styles.previewMeta}>
                <AppIcon name="place" size={16} color={colors.secondary} />
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {venueName.trim()} (Public space confirmed)
                </Text>
              </View>
              <View style={styles.previewMeta}>
                <AppIcon name="groups" size={16} color={colors.onSurfaceVariant} />
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Up to {maxParticipants} people
                </Text>
              </View>
            </View>

            {errorMessage ? (
              <Text
                accessibilityRole="alert"
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
              >
                {errorMessage}
              </Text>
            ) : null}

            <Button
              label="Publish Quick Plan"
              iconName="bolt"
              fullWidth
              loading={submitting}
              onPress={() => void publishQuickPlan()}
              testID="quick-plan-publish-btn"
            />
            <Button
              label="Edit details"
              variant="secondary"
              fullWidth
              onPress={() => setStep('compose')}
            />
          </View>
        ) : (
          <View style={styles.stack}>
            <TextInputField
              label="What are we doing?"
              placeholder="e.g. Sunset filter coffee & sketch"
              value={title}
              onChangeText={setTitle}
              maxLength={70}
              testID="quick-plan-title"
            />

            <View style={styles.group}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Category
              </Text>
              <View style={styles.chipsWrap}>
                {categories.map((cat) => (
                  <FilterChip
                    key={cat.id}
                    label={cat.name}
                    iconName={resolveCategoryIconName(cat.slug, cat.iconName)}
                    selected={(selectedCategory?.id ?? '') === cat.id}
                    onPress={() => setCategoryId(cat.id)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.group}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                When do you want to meet?
              </Text>
              <View style={styles.chipsWrap}>
                {(
                  [
                    { key: '45m', label: 'In 45m', iconName: 'bolt' },
                    { key: '90m', label: 'In 1.5h', iconName: 'schedule' },
                    { key: 'tonight', label: 'Tonight 7:30 PM', iconName: 'nights_stay' },
                  ] as const
                ).map((opt) => (
                  <FilterChip
                    key={opt.key}
                    label={opt.label}
                    iconName={opt.iconName}
                    selected={timePreset === opt.key}
                    onPress={() => setTimePreset(opt.key)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.group}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Pune area
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {neighborhoods.map((nb) => (
                  <FilterChip
                    key={nb.id}
                    label={nb.name}
                    selected={(selectedNeighborhood?.id ?? '') === nb.id}
                    onPress={() => setNeighborhoodId(nb.id)}
                  />
                ))}
              </ScrollView>
            </View>

            <TextInputField
              label="Public venue name"
              placeholder="e.g. Third Wave Coffee, Baner High Street"
              value={venueName}
              onChangeText={setVenueName}
              maxLength={100}
              helperText="Must be a public cafe, park, or sports venue."
              testID="quick-plan-venue"
            />

            <View style={styles.group}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Group size
              </Text>
              <View style={styles.chipsWrap}>
                {[3, 4, 6, 8].map((cap) => (
                  <FilterChip
                    key={cap}
                    label={`Up to ${cap}`}
                    selected={maxParticipants === cap}
                    onPress={() => setMaxParticipants(cap)}
                  />
                ))}
              </View>
            </View>

            <TextInputField
              label="Short note (optional)"
              placeholder="Any casual vibe or table details (20+ chars if customized)"
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={400}
            />

            <View
              style={[
                styles.venueNote,
                { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
              ]}
            >
              <Pressable onPress={validateBeforePreview} style={styles.venueInner}>
                <AppIcon name="verified_user" size={18} color={colors.secondary} />
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant, flex: 1 }]}>
                  Confirmed public meetup space · Free & Open join rule
                </Text>
              </Pressable>
            </View>

            {errorMessage ? (
              <Text
                accessibilityRole="alert"
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
              >
                {errorMessage}
              </Text>
            ) : null}

            <Button
              label="Preview Quick Plan"
              iconName="arrow_forward"
              fullWidth
              onPress={validateBeforePreview}
              testID="quick-plan-preview-btn"
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  stack: { gap: 16 },
  group: { gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsScroll: { gap: 8 },
  venueNote: { padding: 12 },
  venueInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewCard: { borderWidth: 1, padding: 18, gap: 10 },
  previewMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  publishedCard: { borderWidth: 1, padding: 24, alignItems: 'center', gap: 14 },
  successCircle: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  publishedActions: { width: '100%', gap: 10, marginTop: 6 },
});
