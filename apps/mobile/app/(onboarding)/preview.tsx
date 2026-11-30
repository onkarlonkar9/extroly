import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  AUTH_NEXT_ROUTES,
  type AvailabilitySlot,
  type ComfortTag,
  type PreferredGroupSize,
  type ProfileVisibility,
  type AuthMe,
} from '@extroly/contracts';
import { StyleSheet, Text, View } from 'react-native';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { OnboardingStepShell } from '../../src/features/profile/components/OnboardingStepShell';
import { useOnboardingDraftHydration } from '../../src/features/profile/hooks/useOnboardingDraftHydration';
import {
  profileQueryKeys,
  useInterestsQuery,
  useUpdateOwnProfileMutation,
  useUpdateProfilePreferencesMutation,
} from '../../src/features/profile/hooks/useProfileQueries';
import { profileApi } from '../../src/features/profile/api/profileApi';
import { useOnboardingStore } from '../../src/features/profile/store/onboardingStore';
import { Avatar, FilterChip } from '../../src/shared/components';
import { apiClient } from '../../src/shared/api/client';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const GROUP_SIZE_OPTIONS: { value: PreferredGroupSize; label: string }[] = [
  { value: 'ANY', label: 'Any group' },
  { value: 'SMALL_2_4', label: '2–4 people' },
  { value: 'MEDIUM_5_10', label: '5–10 people' },
  { value: 'LARGE_10_PLUS', label: '10+ people' },
];

const COMFORT_OPTIONS: { value: ComfortTag; label: string }[] = [
  { value: 'beginner_friendly', label: 'Beginner friendly' },
  { value: 'alcohol_free', label: 'Alcohol-free' },
  { value: 'pet_friendly', label: 'Pet-friendly' },
  { value: 'early_morning', label: 'Early mornings' },
];

const SLOT_OPTIONS: { value: AvailabilitySlot; label: string }[] = [
  { value: 'weekday_mornings', label: 'Weekday mornings' },
  { value: 'weekday_evenings', label: 'Weekday evenings' },
  { value: 'weekend_mornings', label: 'Weekend mornings' },
  { value: 'weekend_evenings', label: 'Weekend evenings' },
];

const VISIBILITY_OPTIONS: { value: ProfileVisibility; label: string }[] = [
  { value: 'CITY_MEMBERS', label: 'Pune members' },
  { value: 'SHARED_CONTEXT_ONLY', label: 'People I share plans with' },
];

function toggleOption<T extends string>(
  selected: T[],
  value: T,
  update: (next: T[]) => void,
): void {
  update(
    selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value],
  );
}

export default function OnboardingPreviewScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const queryClient = useQueryClient();
  const profileQuery = useOnboardingDraftHydration();
  const interestsQuery = useInterestsQuery();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const updateProfile = useUpdateOwnProfileMutation();
  const updatePreferences = useUpdateProfilePreferencesMutation();
  const setUserMeta = useAuthStore((state) => state.setUserMeta);
  const resetDraft = useOnboardingStore((state) => state.reset);
  const displayName = useOnboardingStore((state) => state.displayName);
  const bio = useOnboardingStore((state) => state.bio);
  const selectedInterestIds = useOnboardingStore((state) => state.selectedInterestIds);
  const neighborhoodId = useOnboardingStore((state) => state.neighborhoodId);
  const discoveryRadiusKm = useOnboardingStore((state) => state.discoveryRadiusKm);
  const profileVisibility = useOnboardingStore((state) => state.profileVisibility);
  const setProfileVisibility = useOnboardingStore((state) => state.setProfileVisibility);
  const preferredGroupSize = useOnboardingStore((state) => state.preferredGroupSize);
  const setPreferredGroupSize = useOnboardingStore((state) => state.setPreferredGroupSize);
  const comfortTags = useOnboardingStore((state) => state.comfortTags);
  const setComfortTags = useOnboardingStore((state) => state.setComfortTags);
  const availabilitySlots = useOnboardingStore((state) => state.availabilitySlots);
  const setAvailabilitySlots = useOnboardingStore((state) => state.setAvailabilitySlots);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const neighborhood = neighborhoodsQuery.data?.find((item) => item.id === neighborhoodId);
  const chosenInterests = useMemo(
    () => (interestsQuery.data ?? []).filter((item) => selectedInterestIds.includes(item.id)),
    [interestsQuery.data, selectedInterestIds],
  );
  const isSaving = updateProfile.isPending || updatePreferences.isPending;

  const finishOnboarding = async () => {
    if (finishing) return;
    if (!neighborhoodId || selectedInterestIds.length < 3 || !displayName.trim()) {
      setError('Complete your name, interests, and neighborhood before finishing.');
      return;
    }
    setError(null);
    setFinishing(true);
    try {
      await updateProfile.mutateAsync({ profileVisibility });
      await updatePreferences.mutateAsync({
        preferredGroupSize,
        comfortTags,
        availabilitySlots,
      });
      await profileApi.completeOnboarding();
      const authMe = await apiClient.get<AuthMe>('/auth/me');
      setUserMeta(authMe);
      await queryClient.invalidateQueries({ queryKey: profileQueryKeys.me });
      resetDraft();
      router.replace(AUTH_NEXT_ROUTES.HOME);
    } catch {
      setError(
        'We couldn’t finish setting up your profile. Your saved choices are here; please try again.',
      );
      setFinishing(false);
    }
  };

  return (
    <OnboardingStepShell
      step={4}
      title="Profile preview"
      subtitle="Here’s what other members can see."
      continueLabel="Finish setup"
      onContinue={finishOnboarding}
      canContinue={
        Boolean(neighborhoodId) && selectedInterestIds.length >= 3 && !profileQuery.isLoading
      }
      loading={isSaving || finishing}
      errorMessage={
        error ??
        (profileQuery.isError ? 'Your profile could not be loaded. Try again shortly.' : null)
      }
      onBack={() => router.back()}
      testID="onboarding-step-4"
    >
      <View
        style={[
          styles.profileCard,
          {
            backgroundColor: colors.surfaceContainerLow,
            borderColor: colors.outlineVariant,
            borderRadius: radii.xl,
          },
        ]}
      >
        <View style={styles.profileHeading}>
          <Avatar name={displayName || 'New member'} uri={profileQuery.data?.avatarUrl} size={80} />
          <View style={styles.profileIdentity}>
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {displayName || 'Your display name'}
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {neighborhood?.name ?? 'Your Pune neighborhood'} · within {discoveryRadiusKm} km
            </Text>
          </View>
        </View>
        {bio.trim() ? (
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
            {bio.trim()}
          </Text>
        ) : null}
        <View style={styles.chips}>
          {chosenInterests.map((interest) => (
            <FilterChip key={interest.id} label={interest.name} selected tone="secondary" />
          ))}
        </View>
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your email and date of birth are never shown on this card.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          Who can see your profile?
        </Text>
        <View style={styles.chips}>
          {VISIBILITY_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={profileVisibility === option.value}
              onPress={() => setProfileVisibility(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          A few optional preferences
        </Text>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          These help us suggest plans that feel right for you. You can change them any time.
        </Text>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          Group size
        </Text>
        <View style={styles.chips}>
          {GROUP_SIZE_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={preferredGroupSize === option.value}
              onPress={() => setPreferredGroupSize(option.value)}
            />
          ))}
        </View>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          Comfort preferences
        </Text>
        <View style={styles.chips}>
          {COMFORT_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={comfortTags.includes(option.value)}
              onPress={() => toggleOption(comfortTags, option.value, setComfortTags)}
            />
          ))}
        </View>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
          When you’re usually free
        </Text>
        <View style={styles.chips}>
          {SLOT_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={availabilitySlots.includes(option.value)}
              onPress={() => toggleOption(availabilitySlots, option.value, setAvailabilitySlots)}
            />
          ))}
        </View>
      </View>
    </OnboardingStepShell>
  );
}

const styles = StyleSheet.create({
  profileCard: { borderWidth: 1, padding: 16, gap: 14 },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileIdentity: { flex: 1, gap: 5 },
  section: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
