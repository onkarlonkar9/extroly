import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DISCOVERY_RADIUS_OPTIONS } from '@extroly/contracts';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import { profileApi } from '../../src/features/profile/api/profileApi';
import { LocationPermissionModal } from '../../src/features/profile/components/LocationPermissionModal';
import { OnboardingStepShell } from '../../src/features/profile/components/OnboardingStepShell';
import { useOnboardingDraftHydration } from '../../src/features/profile/hooks/useOnboardingDraftHydration';
import { useUpdateOwnProfileMutation } from '../../src/features/profile/hooks/useProfileQueries';
import { useOnboardingStore } from '../../src/features/profile/store/onboardingStore';
import {
  FilterChip,
  SearchBar,
} from '../../src/shared/components';
import { VenueLocationMap } from '../../src/features/map/components/VenueLocationMap';
import { PUNE_MAP_CENTER } from '../../src/features/map/mapboxStyle';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function OnboardingNeighborhoodScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  useOnboardingDraftHydration();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const updateProfile = useUpdateOwnProfileMutation();
  const selectedId = useOnboardingStore((state) => state.neighborhoodId);
  const setSelectedId = useOnboardingStore((state) => state.setNeighborhoodId);
  const radius = useOnboardingStore((state) => state.discoveryRadiusKm);
  const setRadius = useOnboardingStore((state) => state.setDiscoveryRadiusKm);
  const [search, setSearch] = useState('');
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const filteredNeighborhoods = useMemo(
    () =>
      (neighborhoodsQuery.data ?? []).filter((neighborhood) =>
        neighborhood.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [neighborhoodsQuery.data, search],
  );
  const selectedNeighborhood = neighborhoodsQuery.data?.find((item) => item.id === selectedId);

  const suggestNeighborhood = async () => {
    setShowLocationPrompt(false);
    setLocationBusy(true);
    setLocationMessage(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setLocationMessage('Location wasn’t shared. You can select a neighborhood below.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const result = await profileApi.resolveNeighborhood({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });
      setSelectedId(result.neighborhood.id);
      setLocationMessage(`Suggested ${result.neighborhood.name}. You can change it below.`);
    } catch {
      setLocationMessage('We couldn’t find a nearby area. Choose one from the list instead.');
    } finally {
      setLocationBusy(false);
    }
  };

  const continueToPreview = async () => {
    if (!selectedId) {
      setError('Choose a Pune neighborhood to continue.');
      return;
    }
    setError(null);
    try {
      await updateProfile.mutateAsync({ neighborhoodId: selectedId, discoveryRadiusKm: radius });
      router.push('/(onboarding)/preview');
    } catch {
      setError('We couldn’t save your neighborhood. Please try again.');
    }
  };

  return (
    <OnboardingStepShell
      step={3}
      title="Your neighborhood"
      subtitle="Choose the area where you’d like to meet people."
      continueLabel="Preview my profile"
      onContinue={continueToPreview}
      canContinue={Boolean(selectedId) && !neighborhoodsQuery.isLoading}
      loading={updateProfile.isPending}
      errorMessage={
        error ??
        (neighborhoodsQuery.isError
          ? 'Neighborhoods are unavailable right now. Try again shortly.'
          : null)
      }
      onBack={() => router.back()}
      testID="onboarding-step-3"
    >
      <View style={styles.locationIntro}>
        <View style={styles.locationCopy}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Use my current location
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            We’ll use it once to suggest a nearby Pune area.
          </Text>
        </View>
        <FilterChip
          label={locationBusy ? 'Finding…' : 'Suggest'}
          iconName="my_location"
          disabled={locationBusy}
          onPress={() => setShowLocationPrompt(true)}
          testID="onboarding-location-suggest"
        />
      </View>
      {locationMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
        >
          {locationMessage}
        </Text>
      ) : null}

      <View style={styles.mapPreviewCard} testID="onboarding-pune-map-preview">
        <VenueLocationMap
          latitude={selectedNeighborhood?.centroidLat ?? PUNE_MAP_CENTER[1]}
          longitude={selectedNeighborhood?.centroidLng ?? PUNE_MAP_CENTER[0]}
          label={
            selectedNeighborhood ? `${selectedNeighborhood.name} · ${radius} km` : `Pune · ${radius} km`
          }
          zoomLevel={selectedNeighborhood ? 13.2 : 11.6}
          height={140}
          interactive={false}
        />
      </View>

      <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
        Or choose an area
      </Text>
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search Pune neighborhoods"
        accessibilityLabel="Search Pune neighborhoods"
        testID="onboarding-neighborhood-search"
      />
      {neighborhoodsQuery.isLoading ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading neighborhoods" />
      ) : (
        <ScrollView
          style={[
            styles.neighborhoodList,
            { borderColor: colors.outlineVariant, borderRadius: radii.lg },
          ]}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          {filteredNeighborhoods.map((neighborhood) => {
            const selected = selectedId === neighborhood.id;
            return (
              <Pressable
                key={neighborhood.id}
                accessible
                accessibilityRole="radio"
                accessibilityLabel={`${neighborhood.name}, ${neighborhood.zone.toLowerCase()} Pune`}
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  setSelectedId(neighborhood.id);
                  setLocationMessage(null);
                  setError(null);
                }}
                style={[
                  styles.neighborhoodRow,
                  {
                    backgroundColor: selected
                      ? colors.primaryContainer
                      : colors.surfaceContainerLowest,
                    borderBottomColor: colors.outlineVariant,
                  },
                ]}
                testID={`neighborhood-${neighborhood.id}`}
              >
                <View style={styles.neighborhoodCopy}>
                  <Text
                    style={[
                      getTextStyle('title-sm', fontsLoaded),
                      { color: selected ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {neighborhood.name}
                  </Text>
                  <Text
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: selected ? colors.onPrimaryContainer : colors.onSurfaceVariant },
                    ]}
                  >
                    {neighborhood.zone.charAt(0) + neighborhood.zone.slice(1).toLowerCase()} Pune
                  </Text>
                </View>
                {selected ? (
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onPrimary }]}>
                    Selected
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
          {filteredNeighborhoods.length === 0 && !neighborhoodsQuery.isLoading ? (
            <Text
              style={[
                styles.emptyText,
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onSurfaceVariant },
              ]}
            >
              No neighborhoods match “{search}”.
            </Text>
          ) : null}
        </ScrollView>
      )}

      {selectedNeighborhood ? (
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your neighborhood: {selectedNeighborhood.name}
        </Text>
      ) : null}

      <View style={styles.radiusSection}>
        <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
          How far would you like to explore?
        </Text>
        <View style={styles.radiusRow}>
          {DISCOVERY_RADIUS_OPTIONS.map((option) => (
            <FilterChip
              key={option}
              label={`${option} km`}
              selected={radius === option}
              onPress={() => setRadius(option)}
              testID={`onboarding-radius-${option}`}
            />
          ))}
        </View>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your precise location is never shown on your profile.
        </Text>
      </View>

      <LocationPermissionModal
        visible={showLocationPrompt}
        onAllow={() => {
          void suggestNeighborhood();
        }}
        onChooseManually={() => setShowLocationPrompt(false)}
      />
    </OnboardingStepShell>
  );
}

const styles = StyleSheet.create({
  locationIntro: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locationCopy: { flex: 1, gap: 4 },
  mapPreviewCard: {
    width: '100%',
  },
  neighborhoodList: { maxHeight: 260, borderWidth: 1, overflow: 'hidden' },
  neighborhoodRow: {
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  neighborhoodCopy: { gap: 3 },
  emptyText: { padding: 16 },
  radiusSection: { gap: 12 },
  radiusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
