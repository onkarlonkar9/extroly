import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { usePublishActivityMutation } from '../../../src/features/activities/hooks/useActivityDetail';
import { useCreateActivityDraftStore } from '../../../src/features/activities/store/createDraftStore';
import { PublishSuccessSheet } from '../../../src/features/activities/components/PublishSuccessSheet';
import { selectIsOffline, useNetworkStore } from '../../../src/shared/store/networkStore';
import {
  Button,
  EditorialIllustration,
  FilterChip,
  OfflineStatusBanner,
  PillBadge,
} from '../../../src/shared/components';
import { resolveCategoryCoverIllustration } from '../../../src/shared/assets/illustrations';
import { isApiClientError } from '../../../src/shared/api/types';
import { getTextStyle, useTheme } from '../../../src/shared/theme';
import { useHomeFeed } from '../../../src/features/home/hooks/useHomeFeed';
import { useNeighborhoodsQuery } from '../../../src/features/auth/hooks/useAuthMutations';

type PublishError = { message: string; retryAfter: number | null };

function localDate(date: string): string {
  return new Date(date).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function CreateActivityPreviewScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const isOffline = useNetworkStore(selectIsOffline);
  const profile = useHomeFeed();
  const neighborhoods = useNeighborhoodsQuery();
  const draft = useCreateActivityDraftStore((state) => state.draft);
  const resetDraft = useCreateActivityDraftStore((state) => state.resetDraft);
  const publish = usePublishActivityMutation();
  const [error, setError] = useState<PublishError | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);

  const category = useMemo(
    () => profile.data?.categories.find((item) => item.id === draft?.categoryId),
    [profile.data?.categories, draft?.categoryId],
  );
  const neighborhood = neighborhoods.data?.find((item) => item.id === draft?.neighborhoodId);

  if (!draft) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.surface }]}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your local plan draft isn’t available.
        </Text>
        <Button label="Start a plan" onPress={() => router.replace('/activities/create/step-1')} />
      </View>
    );
  }

  const defaultCover = resolveCategoryCoverIllustration(category?.slug ?? draft.categorySlug);
  const costLabel =
    draft.costType === 'FREE'
      ? 'Free'
      : draft.costAmountInr !== null
        ? `About ₹${draft.costAmountInr}${draft.costNote ? ` · ${draft.costNote}` : ''}`
        : draft.costNote || 'Shared at venue';

  const publishPlan = async () => {
    if (isOffline) {
      setError({
        message: 'Draft saved locally — connect to internet to publish.',
        retryAfter: null,
      });
      return;
    }
    setError(null);
    try {
      const created = await publish.mutateAsync({
        idempotencyKey: draft.idempotencyKey,
        input: {
          status: 'PUBLISHED',
          title: draft.title.trim(),
          categoryId: draft.categoryId ?? '',
          description: draft.description.trim(),
          joinRule: draft.joinRule,
          startTime: draft.startTime,
          endTime: draft.endTime,
          neighborhoodId: draft.neighborhoodId ?? '',
          venueName: draft.venueName.trim(),
          venueAddress: draft.venueAddress.trim(),
          lat: draft.lat ?? 0,
          lng: draft.lng ?? 0,
          ...(draft.meetingPointInstructions.trim()
            ? { meetingPointInstructions: draft.meetingPointInstructions.trim() }
            : {}),
          isPublicVenueConfirmed: true,
          maxParticipants: draft.maxParticipants,
          skillLevel: draft.skillLevel,
          costType: draft.costType,
          ...(draft.costAmountInr !== null ? { costAmountInr: draft.costAmountInr } : {}),
          ...(draft.costNote.trim() ? { costNote: draft.costNote.trim() } : {}),
          vibeTags: draft.vibeTags,
          ...(draft.guidelines.trim() ? { guidelines: draft.guidelines.trim() } : {}),
          ...(draft.coverAssetId ? { coverAssetId: draft.coverAssetId } : {}),
          ...(draft.communityId ? { communityId: draft.communityId } : {}),
          visibility: draft.visibility,
          waitlistEnabled: draft.waitlistEnabled,
          recurrence: draft.recurrence,
        },
      });
      setPublishedId(created.id);
    } catch (publishError) {
      if (isApiClientError(publishError)) {
        if (publishError.code === 'HOSTING_LIMIT_EXCEEDED') {
          setError({
            message: 'You already have an active upcoming plan — manage or complete it first.',
            retryAfter: null,
          });
        } else if (publishError.code === 'RESIDENTIAL_VENUE_DETECTED') {
          setError({
            message:
              'That location looks residential. Go back and choose a public cafe, park, or venue.',
            retryAfter: null,
          });
        } else if (publishError.code === 'RATE_LIMITED') {
          setError({
            message:
              'You’ve reached today’s plan publishing limit. Your draft is saved; try again later.',
            retryAfter: publishError.retryAfterSec,
          });
        } else if (publishError.code === 'EMAIL_UNVERIFIED') {
          setError({
            message: 'Verify your email before publishing. Your draft is saved here.',
            retryAfter: null,
          });
        } else if (publishError.isNetworkError) {
          setError({
            message: 'Draft saved locally — connect to internet to publish.',
            retryAfter: null,
          });
        } else if (publishError.details[0]?.message) {
          setError({ message: publishError.details[0].message, retryAfter: null });
        } else {
          setError({
            message:
              publishError.message || 'The plan could not be published. Your draft is saved.',
            retryAfter: null,
          });
        }
      } else {
        setError({
          message:
            'The plan could not be published. Your draft is saved; retry when you’re connected.',
          retryAfter: null,
        });
      }
    }
  };

  const goToCreatedActivity = () => {
    const id = publishedId;
    if (!id) return;
    resetDraft();
    router.replace({ pathname: '/activities/[id]', params: { id } });
  };
  const goToMyActivities = () => {
    resetDraft();
    router.replace('/profile/my-activities');
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]} testID="screen-SCR-CRT-04">
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Button label="Back" variant="tertiary" compact onPress={() => router.back()} />
        <Text
          accessibilityRole="header"
          style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}
        >
          Preview plan
        </Text>
        <View style={styles.editPills}>
          <FilterChip label="Details" onPress={() => router.replace('/activities/create/step-1')} />
          <FilterChip label="Time" onPress={() => router.replace('/activities/create/step-2')} />
          <FilterChip label="Spots" onPress={() => router.replace('/activities/create/step-3')} />
        </View>
      </View>
      <OfflineStatusBanner
        visible={isOffline}
        message="Draft saved locally — connect to internet to publish"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.previewBanner,
            { backgroundColor: colors.secondaryContainer, borderRadius: radii.lg },
          ]}
        >
          <Text
            style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSecondaryContainer }]}
          >
            Preview mode — not live yet
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
              backgroundColor: colors.surfaceContainerLowest,
            },
          ]}
        >
          <View style={styles.hero}>
            {draft.coverUrl ? (
              <Image
                source={{ uri: draft.coverUrl }}
                resizeMode="cover"
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <EditorialIllustration name={defaultCover.key} height={186} borderRadius={radii.lg} />
            )}
            <View style={styles.heroBadge}>
              <PillBadge label={`1/${draft.maxParticipants} going`} tone="primary" />
            </View>
          </View>
          <View style={styles.cardBody}>
            {category ? (
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primaryContainer }]}
              >
                {category.name}
              </Text>
            ) : null}
            <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
              {draft.title || 'Your plan title'}
            </Text>
            <View style={styles.infoLine}>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {localDate(draft.startTime)}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {draft.venueName || 'Public venue'}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {neighborhood?.name ?? 'Pune neighborhood'}
              </Text>
            </View>
            <View
              style={[
                styles.venueBlock,
                { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
              ]}
            >
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                {draft.venueName || 'Venue'}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {draft.venueAddress || 'Public venue address'}
              </Text>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Exact meetup instructions are hidden until someone joins.
              </Text>
            </View>
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
              {draft.description || 'Your plan description will appear here.'}
            </Text>
            <View style={styles.badges}>
              <PillBadge label={costLabel} tone="neutral" />
              <PillBadge
                label={
                  draft.visibility === 'PRIVATE'
                    ? 'Private · Invite-only'
                    : draft.visibility === 'CONNECTIONS'
                      ? 'Connections only'
                      : draft.visibility === 'COMMUNITY_ONLY'
                        ? 'Community only'
                        : draft.visibility === 'UNLISTED'
                          ? 'Unlisted link'
                          : 'Public'
                }
                iconName={draft.visibility === 'PRIVATE' ? 'lock' : 'public'}
                tone={draft.visibility === 'PRIVATE' ? 'neutral' : 'primary'}
              />
              <PillBadge
                label={draft.joinRule === 'OPEN' ? 'Open to all' : 'Approval required'}
                tone="secondary"
              />
              <PillBadge
                label={draft.skillLevel.replaceAll('_', ' ').toLowerCase()}
                tone="neutral"
              />
            </View>
            {draft.vibeTags.length ? (
              <View style={styles.badges}>
                {draft.vibeTags.map((tag) => (
                  <PillBadge key={tag} label={tag.replaceAll('_', ' ')} tone="neutral" />
                ))}
              </View>
            ) : null}
            {draft.guidelines ? (
              <View
                style={[
                  styles.venueBlock,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
                ]}
              >
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Guidelines
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {draft.guidelines}
                </Text>
              </View>
            ) : null}
            <View style={[styles.hostCard, { borderTopColor: colors.outlineVariant }]}>
              <View
                style={[
                  styles.hostAvatar,
                  { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
                ]}
              >
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onPrimary }]}>
                  Y
                </Text>
              </View>
              <View>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  You · Host
                </Text>
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Your spot is included in the total.
                </Text>
              </View>
            </View>
          </View>
        </View>
        {draft.communityId ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            This plan will also appear in its linked community.
          </Text>
        ) : null}
        {error ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.errorCard,
              {
                borderColor: colors.error,
                backgroundColor: colors.errorContainer,
                borderRadius: radii.lg,
              },
            ]}
          >
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}
            >
              {error.message}
            </Text>
            {error.retryAfter ? (
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onErrorContainer }]}
              >
                Retry in about {Math.ceil(error.retryAfter / 60)} minutes.
              </Text>
            ) : null}
            {isOffline ? (
              <Button
                label="Retry publish"
                variant="secondary"
                fullWidth
                disabled
                onPress={() => void publishPlan()}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View
        style={[
          styles.footer,
          { backgroundColor: colors.surfaceContainerLowest, borderTopColor: colors.outlineVariant },
        ]}
      >
        <Button
          label="Publish plan"
          iconName="arrow_forward"
          fullWidth
          loading={publish.isPending}
          disabled={publish.isPending || isOffline}
          onPress={() => void publishPlan()}
          testID="activity-publish"
        />
      </View>
      {publishedId ? (
        <PublishSuccessSheet
          visible
          activityId={publishedId}
          activityTitle={draft.title}
          onViewPlan={goToCreatedActivity}
          onMyActivities={goToMyActivities}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  editPills: { flexDirection: 'row', gap: 8 },
  content: { padding: 16, paddingBottom: 130, gap: 16 },
  previewBanner: { padding: 12, alignItems: 'center' },
  card: { borderWidth: 1, overflow: 'hidden' },
  hero: { minHeight: 186, position: 'relative', overflow: 'hidden' },
  heroBadge: { position: 'absolute', top: 12, left: 12 },
  cardBody: { padding: 16, gap: 12 },
  infoLine: { gap: 4 },
  venueBlock: { padding: 12, gap: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hostCard: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hostAvatar: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  errorCard: { padding: 14, borderWidth: 1, gap: 8 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
});
