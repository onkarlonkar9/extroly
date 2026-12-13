import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { KudosBadge } from '@extroly/contracts';
import { useActivityParticipantsQuery } from '../../../src/features/activities/hooks/useActivityDetail';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import {
  useActivityReviewsQuery,
  useGiveKudosMutation,
  useSubmitReviewMutation,
} from '../../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  Button,
  FilterChip,
  PillBadge,
  TextInputField,
  TopAppHeader,
} from '../../../src/shared/components';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

const KUDOS_OPTIONS: Array<{ badge: KudosBadge; label: string }> = [
  { badge: 'GREAT_HOST', label: 'Great Host' },
  { badge: 'WARM_WELCOME', label: 'Warm Welcome' },
  { badge: 'PUNCTUAL', label: 'Punctual' },
  { badge: 'GREAT_CONVERSATION', label: 'Great Conversation' },
  { badge: 'SAFE_ORGANIZER', label: 'Safe Organizer' },
];

export default function ActivityReviewScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const profile = useOwnProfileQuery();
  const participantsQuery = useActivityParticipantsQuery(activityId, Boolean(activityId));
  const reviewsQuery = useActivityReviewsQuery(activityId);
  const submitReview = useSubmitReviewMutation(activityId);
  const giveKudos = useGiveKudosMutation(activityId);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [selectedKudos, setSelectedKudos] = useState<KudosBadge[]>(['GREAT_HOST']);
  const [selectedPeerId, setSelectedPeerId] = useState<string>('');
  const [peerBadge, setPeerBadge] = useState<KudosBadge>('WARM_WELCOME');
  const [peerNote, setPeerNote] = useState('');

  const otherParticipants = (participantsQuery.data?.confirmed ?? []).filter(
    (p) => p.userId !== profile.data?.id,
  );
  const activePeerId = selectedPeerId || otherParticipants[0]?.userId || '';

  const sendPeerKudos = async () => {
    if (!activePeerId) {
      showToast({ message: 'Select an attendee to recognize.' });
      return;
    }
    try {
      await giveKudos.mutateAsync({
        toUserId: activePeerId,
        badge: peerBadge,
        note: peerNote.trim() || undefined,
      });
      setPeerNote('');
      showToast({ message: 'Kudos sent! Appreciation badge shared.' });
    } catch {
      showToast({ message: 'Could not send kudos right now.' });
    }
  };

  const toggleKudos = (badge: KudosBadge) => {
    setSelectedKudos((prev) =>
      prev.includes(badge) ? prev.filter((item) => item !== badge) : [...prev, badge],
    );
  };

  const handleSubmit = async () => {
    try {
      await submitReview.mutateAsync({
        rating,
        comment: comment.trim() || undefined,
        kudosTags: selectedKudos,
      });
      setComment('');
      showToast({ message: 'Thank you for rating this plan!' });
    } catch {
      showToast({ message: 'Join as a confirmed attendee to post a review.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-activity-review">
      <TopAppHeader
        variant="stickyBar"
        title="Rate & Review"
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
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            How was the meetup?
          </Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                onPress={() => setRating(star)}
                accessibilityLabel={`Rate ${star} stars`}
                style={styles.starBtn}
              >
                <AppIcon
                  name="star"
                  size={34}
                  filled={star <= rating}
                  color={star <= rating ? colors.primaryContainer : colors.outlineVariant}
                />
              </Pressable>
            ))}
          </View>

          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Group kudos badges
          </Text>
          <View style={styles.kudosWrap}>
            {KUDOS_OPTIONS.map((item) => (
              <FilterChip
                key={item.badge}
                label={item.label}
                selected={selectedKudos.includes(item.badge)}
                onPress={() => toggleKudos(item.badge)}
              />
            ))}
          </View>

          <TextInputField
            label="Written review (optional)"
            placeholder="Share what made the venue or group welcoming"
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={600}
            testID="review-comment-input"
          />

          <Button
            label="Submit Review"
            fullWidth
            loading={submitReview.isPending}
            onPress={() => void handleSubmit()}
            testID="review-submit"
          />
        </View>

        {otherParticipants.length > 0 ? (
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
              Rate Participants · Send Kudos
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Appreciate fellow Pune attendees who made this session memorable.
            </Text>
            <View style={styles.kudosWrap}>
              {otherParticipants.map((p) => (
                <FilterChip
                  key={p.userId}
                  label={p.displayName}
                  selected={activePeerId === p.userId}
                  onPress={() => setSelectedPeerId(p.userId)}
                />
              ))}
            </View>
            <View style={styles.kudosWrap}>
              {KUDOS_OPTIONS.map((item) => (
                <FilterChip
                  key={item.badge}
                  label={item.label}
                  selected={peerBadge === item.badge}
                  onPress={() => setPeerBadge(item.badge)}
                />
              ))}
            </View>
            <TextInputField
              label="Quick note (optional)"
              placeholder="Great conversation and warm welcome!"
              value={peerNote}
              onChangeText={setPeerNote}
              maxLength={200}
              testID="review-kudos-note"
            />
            <Button
              label="Send Kudos"
              iconName="verified"
              variant="secondary"
              fullWidth
              loading={giveKudos.isPending}
              onPress={() => void sendPeerKudos()}
              testID="review-send-kudos"
            />
          </View>
        ) : null}

        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          Reviews ({reviewsQuery.data?.reviewCount ?? 0})
        </Text>
        <View style={styles.list}>
          {(reviewsQuery.data?.items ?? []).map((rev) => (
            <View
              key={rev.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <View style={styles.revHeader}>
                <Avatar name={rev.reviewerName} uri={rev.reviewerAvatarUrl} size={36} />
                <Text style={[getTextStyle('title-sm', fontsLoaded), styles.revName, { color: colors.onSurface }]}>
                  {rev.reviewerName}
                </Text>
                <PillBadge label={`${rev.rating} ★`} tone="secondary" />
              </View>
              {rev.comment ? (
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  {rev.comment}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 16, borderWidth: 1, gap: 12 },
  starsRow: { flexDirection: 'row', gap: 10 },
  starBtn: { padding: 4 },
  kudosWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 10 },
  revHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  revName: { flex: 1 },
});
