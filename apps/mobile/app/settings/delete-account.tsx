import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMyActivitiesQuery } from '../../src/features/activities/hooks/useActivityDetail';
import { settingsApi } from '../../src/features/settings/api/settingsApi';
import { clearLocalSession } from '../../src/features/auth/session';
import { isApiClientError } from '../../src/shared/api/types';
import {
  Button,
  OfflineStatusBanner,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const REASONS = [
  'Taking a break',
  'Not finding relevant plans',
  'Privacy concerns',
  'Other',
] as const;

export default function DeleteAccountScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const isOffline = useNetworkStore(selectIsOffline);
  const showToast = useToastStore((state) => state.showToast);
  const upcoming = useMyActivitiesQuery('upcoming');
  const [step, setStep] = useState<1 | 2>(1);
  const [reason, setReason] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (upcoming.hasNextPage && !upcoming.isFetchingNextPage) {
      void upcoming.fetchNextPage();
    }
  }, [upcoming.data, upcoming.fetchNextPage, upcoming.hasNextPage, upcoming.isFetchingNextPage]);

  const activities = useMemo(
    () => upcoming.data?.pages.flatMap((page) => page.items) ?? [],
    [upcoming.data],
  );
  const now = Date.now();
  const hostedCount = activities.filter(
    (activity) =>
      activity.viewerStatus === 'HOST' &&
      ['PUBLISHED', 'FULL', 'IN_PROGRESS'].includes(activity.status) &&
      new Date(activity.endTime).getTime() > now,
  ).length;
  const joinedCount = activities.filter(
    (activity) =>
      activity.viewerStatus === 'JOINED' &&
      ['PUBLISHED', 'FULL'].includes(activity.status) &&
      new Date(activity.startTime).getTime() > now,
  ).length;
  const impactReady = Boolean(
    upcoming.data && !upcoming.hasNextPage && !upcoming.isFetchingNextPage && !upcoming.isError,
  );

  const submitDeletion = async () => {
    setError(null);
    if (!password.trim()) {
      setError('Enter your current password to continue.');
      return;
    }
    if (isOffline || pending) return;
    setPending(true);
    try {
      await settingsApi.deleteAccount({ password, ...(reason ? { reason } : {}) });
      await clearLocalSession();
      router.replace('/(auth)/sign-in');
      showToast({ message: 'Account deletion scheduled.' });
    } catch (cause) {
      if (isApiClientError(cause) && cause.code === 'WRONG_PASSWORD') {
        setError('That password is incorrect. Please try again.');
      } else if (isApiClientError(cause) && cause.code === 'ACCOUNT_DELETED') {
        await clearLocalSession();
        router.replace('/(auth)/sign-in');
      } else {
        setError('We couldn’t schedule deletion. Check your connection and try again.');
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}
      testID="screen-SCR-SET-04"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Delete account"
        onBackPress={() => (step === 2 ? setStep(1) : router.back())}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OfflineStatusBanner
          visible={isOffline}
          message="Internet required to permanently delete account"
        />

        {step === 1 ? (
          <>
            <View
              style={[
                styles.warningCard,
                { backgroundColor: colors.errorContainer, borderRadius: radii.xl },
              ]}
            >
              <AppIcon name="warning" size={24} color={colors.error} />
              <Text
                style={[
                  getTextStyle('headline-sm', fontsLoaded),
                  { color: colors.onErrorContainer },
                ]}
              >
                Before you go
              </Text>
              {upcoming.isError ? (
                <View style={styles.impactError}>
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onErrorContainer },
                    ]}
                  >
                    We couldn’t load your upcoming plans to calculate the impact.
                  </Text>
                  <Button
                    label="Retry"
                    variant="secondary"
                    compact
                    onPress={() => void upcoming.refetch()}
                  />
                </View>
              ) : (
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onErrorContainer }]}
                >
                  {impactReady
                    ? `This cancels ${hostedCount} upcoming hosted ${hostedCount === 1 ? 'plan' : 'plans'}, leaves ${joinedCount} joined ${joinedCount === 1 ? 'activity' : 'activities'}, removes your connections, and anonymizes your profile immediately. Your email, date of birth, and bio are permanently purged after 14 days.`
                    : 'Checking your upcoming plans…'}
                </Text>
              )}
            </View>

            <View style={styles.reasonSection}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Why are you leaving? (optional)
              </Text>
              {REASONS.map((option) => {
                const selected = reason === option;
                return (
                  <Pressable
                    key={option}
                    accessible
                    accessibilityRole="radio"
                    accessibilityLabel={option}
                    accessibilityState={{ checked: selected }}
                    onPress={() => setReason(selected ? null : option)}
                    style={[
                      styles.reasonRow,
                      {
                        borderColor: colors.outlineVariant,
                        backgroundColor: colors.surfaceContainerLowest,
                        borderRadius: radii.lg,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.radio,
                        { borderColor: selected ? colors.primary : colors.outline },
                      ]}
                    >
                      {selected ? (
                        <View style={[styles.radioFill, { backgroundColor: colors.primary }]} />
                      ) : null}
                    </View>
                    <Text
                      style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Button
              label="Continue"
              variant="secondary"
              fullWidth
              onPress={() => setStep(2)}
              disabled={!impactReady}
              testID="delete-account-continue"
            />
            <Button
              label="Keep my account"
              variant="tertiary"
              fullWidth
              onPress={() => router.back()}
            />
          </>
        ) : (
          <>
            <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
              Confirm it’s you
            </Text>
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Enter your current password to schedule deletion. You’ll be signed out on this device.
            </Text>
            <TextInputField
              label="Current password"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setError(null);
              }}
              placeholder="Enter your password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              testID="delete-account-password"
            />
            {error ? (
              <Text
                accessibilityRole="alert"
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
              >
                {error}
              </Text>
            ) : null}
            <Button
              label="Permanently delete account"
              variant="destructive"
              fullWidth
              loading={pending}
              disabled={!password.trim() || isOffline}
              onPress={() => void submitDeletion()}
              testID="delete-account-confirm"
            />
            <Button
              label="Keep my account"
              variant="secondary"
              fullWidth
              onPress={() => setStep(1)}
              disabled={pending}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 20, padding: 16, paddingBottom: 32 },
  warningCard: { padding: 18, gap: 10 },
  impactError: { gap: 10 },
  reasonSection: { gap: 10 },
  reasonRow: {
    minHeight: 52,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioFill: { width: 10, height: 10, borderRadius: 5 },
});
