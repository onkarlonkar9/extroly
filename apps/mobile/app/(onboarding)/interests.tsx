import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, SearchBar, type AppIconName } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { OnboardingStepShell } from '../../src/features/profile/components/OnboardingStepShell';
import { useOnboardingDraftHydration } from '../../src/features/profile/hooks/useOnboardingDraftHydration';
import {
  useInterestsQuery,
  useReplaceProfileInterestsMutation,
} from '../../src/features/profile/hooks/useProfileQueries';
import { useOnboardingStore } from '../../src/features/profile/store/onboardingStore';

const INTEREST_ICON_BY_SLUG: Record<string, AppIconName> = {
  wellness: 'self_improvement',
  yoga: 'self_improvement',
  cafes: 'local_cafe',
  coffee: 'local_cafe',
  sports: 'sports_tennis',
  badminton: 'sports_tennis',
  running: 'directions_run',
  outdoors: 'forest',
  trekking: 'landscape',
  books: 'menu_book',
  film: 'photo_camera',
  art: 'palette',
  music: 'music_note',
  board_games: 'casino',
  'board-games': 'casino',
  tech: 'terminal',
  photography: 'photo_camera',
  food: 'restaurant',
};

function iconForInterest(slug: string, iconName?: string | null): AppIconName {
  if (iconName && iconName.trim().length > 0) {
    return iconName as AppIconName;
  }
  const key = slug.toLowerCase();
  for (const [prefix, icon] of Object.entries(INTEREST_ICON_BY_SLUG)) {
    if (key.includes(prefix)) return icon;
  }
  return 'interests';
}

export default function OnboardingInterestsScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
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
        <View style={styles.interestGrid} testID="onboarding-interest-grid">
          {filteredInterests.map((interest) => {
            const selected = selectedIds.includes(interest.id);
            const disabled = !selected && selectedIds.length >= 10;
            const iconName = iconForInterest(interest.slug, interest.iconName);
            return (
              <Pressable
                key={interest.id}
                accessible
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled }}
                accessibilityLabel={interest.name}
                disabled={disabled}
                onPress={() => toggleInterest(interest.id)}
                style={({ pressed }) => [
                  styles.interestCard,
                  {
                    borderRadius: radii.lg,
                    borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                    backgroundColor: selected
                      ? colors.primaryContainer
                      : colors.surfaceContainerLow,
                    opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
                  },
                ]}
                testID={`interest-${interest.slug}`}
              >
                <View
                  style={[
                    styles.interestIconCircle,
                    {
                      borderRadius: radii.full,
                      backgroundColor: selected
                        ? colors.surfaceContainerLowest
                        : colors.surfaceVariant,
                    },
                  ]}
                >
                  <AppIcon
                    name={iconName}
                    size={20}
                    color={selected ? colors.primaryContainer : colors.primary}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={[
                    getTextStyle('label-md', fontsLoaded),
                    styles.interestLabel,
                    { color: selected ? colors.onPrimary : colors.onSurface },
                  ]}
                >
                  {interest.name}
                </Text>
              </Pressable>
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
  interestGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  interestCard: {
    width: '48%',
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  interestIconCircle: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interestLabel: {
    flex: 1,
    minWidth: 0,
  },
});
