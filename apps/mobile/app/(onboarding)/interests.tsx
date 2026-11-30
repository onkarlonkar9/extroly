import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FilterChip, SearchBar } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { OnboardingStepShell } from '../../src/features/profile/components/OnboardingStepShell';
import { useOnboardingDraftHydration } from '../../src/features/profile/hooks/useOnboardingDraftHydration';
import {
  useInterestsQuery,
  useReplaceProfileInterestsMutation,
} from '../../src/features/profile/hooks/useProfileQueries';
import { useOnboardingStore } from '../../src/features/profile/store/onboardingStore';

export default function OnboardingInterestsScreen(): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  useOnboardingDraftHydration();
  const interestsQuery = useInterestsQuery();
  const replaceInterests = useReplaceProfileInterestsMutation();
  const selectedIds = useOnboardingStore((state) => state.selectedInterestIds);
  const setSelectedIds = useOnboardingStore((state) => state.setSelectedInterestIds);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const filteredInterests = useMemo(
    () =>
      (interestsQuery.data ?? []).filter((interest) =>
        interest.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [interestsQuery.data, search],
  );

  const toggleInterest = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((selected) => selected !== id));
      setError(null);
      return;
    }
    if (selectedIds.length >= 10) return;
    setSelectedIds([...selectedIds, id]);
    setError(null);
  };

  const continueToNeighborhood = async () => {
    setError(null);
    try {
      await replaceInterests.mutateAsync(selectedIds);
      router.push('/(onboarding)/neighborhood');
    } catch {
      setError('We couldn’t save your interests. Please try again.');
    }
  };

  return (
    <OnboardingStepShell
      step={2}
      title="Your interests"
      subtitle="Pick a few things you’d enjoy doing with people."
      continueLabel="Choose my neighborhood"
      onContinue={continueToNeighborhood}
      canContinue={selectedIds.length >= 3 && selectedIds.length <= 10 && !interestsQuery.isLoading}
      loading={replaceInterests.isPending}
      errorMessage={
        error ??
        (interestsQuery.isError ? 'Interests are unavailable right now. Try again shortly.' : null)
      }
      onBack={() => router.back()}
      testID="onboarding-step-2"
    >
      <View style={styles.countRow}>
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          {selectedIds.length} selected
        </Text>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Choose 3–10
        </Text>
      </View>
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search interests"
        accessibilityLabel="Search interests"
        testID="onboarding-interest-search"
      />
      {interestsQuery.isLoading ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading interests" />
      ) : interestsQuery.data?.length === 0 ? (
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          No interests are available yet.
        </Text>
      ) : filteredInterests.length > 0 ? (
        <View style={styles.chips}>
          {filteredInterests.map((interest) => {
            const selected = selectedIds.includes(interest.id);
            return (
              <FilterChip
                key={interest.id}
                label={interest.name}
                selected={selected}
                disabled={!selected && selectedIds.length >= 10}
                onPress={() => toggleInterest(interest.id)}
                testID={`interest-${interest.slug}`}
              />
            );
          })}
        </View>
      ) : (
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          No interests match “{search}”.
        </Text>
      )}
    </OnboardingStepShell>
  );
}

const styles = StyleSheet.create({
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
