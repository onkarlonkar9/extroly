import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { router, type Href } from 'expo-router';
import type { ProfileVisibility } from '@extroly/contracts';
import { LegalSheet } from '../../src/features/auth/components/LegalSheet';
import { NeighborhoodPickerSheet } from '../../src/features/home/components/NeighborhoodPickerSheet';
import {
  profileQueryKeys,
  useOwnProfileQuery,
  useUpdateOwnProfileMutation,
} from '../../src/features/profile/hooks/useProfileQueries';
import { useQueryClient } from '@tanstack/react-query';
import { StateWrapper, TopAppHeader } from '../../src/shared/components';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { useToastStore } from '../../src/shared/store/toastStore';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import {
  SettingsActionRow,
  SettingsGroup,
  SettingsInfoCard,
  SettingsSwitchRow,
} from '../../src/features/settings/components/SettingsPrimitives';

type LocationStatus = 'checking' | 'granted' | 'off';

export default function LocationPrivacySettingsScreen(): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const queryClient = useQueryClient();
  const profileQuery = useOwnProfileQuery();
  const updateProfile = useUpdateOwnProfileMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const showToast = useToastStore((state) => state.showToast);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('checking');
  const [pickerVisible, setPickerVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  const refreshLocationStatus = () => {
    if (Platform.OS === 'web') {
      setLocationStatus('off');
      return;
    }
    void Location.getForegroundPermissionsAsync()
      .then((permission) => setLocationStatus(permission.granted ? 'granted' : 'off'))
      .catch(() => setLocationStatus('off'));
  };

  useEffect(() => {
    refreshLocationStatus();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshLocationStatus();
    });
    return () => subscription.remove();
  }, []);

  const askForLocation = async () => {
    if (Platform.OS === 'web') {
      showToast({ message: 'Choose your Pune neighborhood to personalize discovery.' });
      return;
    }
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.canAskAgain) {
      await Linking.openSettings();
      return;
    }
    const result = await Location.requestForegroundPermissionsAsync();
    setLocationStatus(result.granted ? 'granted' : 'off');
    if (!result.granted && !result.canAskAgain) {
      showToast({ message: 'Location is off. Your selected neighborhood will still work.' });
    }
  };

  const confirmEnableLocation = () => {
    Alert.alert(
      'Use location while using Extroly',
      'Your location is used only while the app is open to find nearby Pune plans. Background location is never used.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Continue', onPress: () => void askForLocation() },
      ],
    );
  };

  const changeVisibility = (showToCity: boolean) => {
    const next: ProfileVisibility = showToCity ? 'CITY_MEMBERS' : 'SHARED_CONTEXT_ONLY';
    const previous = profileQuery.data;
    if (isOffline) {
      showToast({ message: 'Connect to the internet to update profile visibility.' });
      return;
    }
    if (previous) {
      queryClient.setQueryData(profileQueryKeys.me, { ...previous, profileVisibility: next });
    }
    updateProfile.mutate(
      { profileVisibility: next },
      {
        onError: () => {
          if (previous) queryClient.setQueryData(profileQueryKeys.me, previous);
          showToast({ message: 'We couldn’t update profile visibility. Please try again.' });
        },
      },
    );
  };

  if (profileQuery.isPending && !profileQuery.data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader
          variant="stickyBar"
          title="Location & Privacy"
          onBackPress={() => router.back()}
        />
        <View style={styles.loading}>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Loading privacy settings…
          </Text>
        </View>
      </View>
    );
  }

  if (!profileQuery.data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader
          variant="stickyBar"
          title="Location & Privacy"
          onBackPress={() => router.back()}
        />
        <StateWrapper
          isLoading={false}
          isError
          errorTitle="Privacy settings didn’t load"
          errorMessage="Check your connection and try again."
          onRetry={() => void profileQuery.refetch()}
        >
          <View />
        </StateWrapper>
      </View>
    );
  }

  const profile = profileQuery.data;
  const showToCity = profile.profileVisibility === 'CITY_MEMBERS';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-SET-03">
      <TopAppHeader
        variant="stickyBar"
        title="Location & Privacy"
        onBackPress={() => router.back()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SettingsInfoCard
          icon="shield"
          title="Your Privacy Baseline"
          message="Your exact home address and date of birth stay private. Background location is never collected."
        />

        <SettingsGroup label="LOCATION">
          <SettingsActionRow
            icon="location_on"
            title="Home neighborhood & radius"
            subtitle={`${profile.neighborhood?.name ?? 'Choose a neighborhood'} · ${profile.discoveryRadiusKm} km`}
            onPress={() => setPickerVisible(true)}
            testID="privacy-neighborhood"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="my_location"
            title="Foreground GPS"
            subtitle={
              locationStatus === 'checking'
                ? 'Checking permission…'
                : locationStatus === 'granted'
                  ? 'Granted · used only while the app is open'
                  : 'Off · using your selected neighborhood'
            }
            onPress={
              locationStatus === 'granted'
                ? () => void Linking.openSettings()
                : confirmEnableLocation
            }
            testID="privacy-foreground-gps"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <View style={styles.backgroundGpsRow} testID="privacy-background-gps">
            <View style={[styles.iconWell, { backgroundColor: colors.surfaceContainerLow }]}>
              <AppIcon name="lock" size={20} color={colors.primary} />
            </View>
            <View style={styles.rowCopy}>
              <Text
                accessibilityLabel="Background GPS: Always Off in MVP"
                style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
              >
                Background GPS: Always Off in MVP
              </Text>
            </View>
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
              Always off
            </Text>
          </View>
        </SettingsGroup>

        <SettingsGroup label="PROFILE VISIBILITY">
          <SettingsSwitchRow
            title="Visible to logged-in Pune members"
            subtitle={
              showToCity
                ? 'Other Pune members can find your profile.'
                : 'Only shared plan co-participants can find your profile.'
            }
            value={showToCity}
            onValueChange={changeVisibility}
            disabled={isOffline || updateProfile.isPending}
            testID="privacy-profile-visibility"
          />
        </SettingsGroup>

        <SettingsGroup label="SAFETY & POLICY">
          <SettingsActionRow
            icon="block"
            title="Blocked Users"
            subtitle="Review and unblock people"
            onPress={() => router.push('/safety/blocked-users' as Href)}
            testID="privacy-blocked-users"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="lock"
            title="Privacy Policy"
            onPress={() => setPrivacyVisible(true)}
            testID="privacy-policy"
          />
        </SettingsGroup>
        {profileQuery.isError ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Couldn’t refresh your profile. Showing the last saved settings.
          </Text>
        ) : null}
        {updateProfile.isError ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
            Your visibility change wasn’t saved.
          </Text>
        ) : null}
      </ScrollView>

      <NeighborhoodPickerSheet
        visible={pickerVisible}
        neighborhoodId={profile.neighborhood?.id}
        radiusKm={profile.discoveryRadiusKm}
        onClose={() => setPickerVisible(false)}
        onApplied={() => void profileQuery.refetch()}
      />
      <LegalSheet
        document={privacyVisible ? 'privacy' : null}
        onClose={() => setPrivacyVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6FAFE' },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 62 },
  backgroundGpsRow: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWell: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
