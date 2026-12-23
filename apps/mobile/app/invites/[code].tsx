import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { useInviteDetailQuery, useRedeemInviteMutation } from '../../src/features/social/hooks/usePhase23';
import {
  Avatar,
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function RedeemInviteCodeScreen(): React.JSX.Element {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const inviteCode = Array.isArray(code) ? (code[0] ?? '') : (code ?? '');
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const authStatus = useAuthStore((state) => state.status);
  const setPendingDeepLinkPath = useAuthStore((state) => state.setPendingDeepLinkPath);

  const query = useInviteDetailQuery(inviteCode);
  const redeem = useRedeemInviteMutation();

  const handleAccept = async () => {
    if (authStatus === 'bootstrapping') return;
    if (authStatus !== 'authenticated') {
      setPendingDeepLinkPath(`/invite/${inviteCode}`);
      const authRoute =
        authStatus === 'needs_verification'
          ? '/(auth)/verify-otp'
          : authStatus === 'needs_onboarding'
            ? '/(onboarding)/about-you'
            : '/(auth)/welcome';
      router.replace(authRoute as Href);
      showToast({ message: 'Sign in to accept this invite. We’ll return you here afterward.' });
      return;
    }
    try {
      const res = await redeem.mutateAsync(inviteCode);
      showToast({ message: 'Connected! Welcome to their circle.' });
      if (res.activityId) {
        router.replace(`/activities/${res.activityId}` as Href);
      } else {
        router.replace(`/people/${res.connectedUserId}` as Href);
      }
    } catch {
      showToast({ message: 'Could not redeem invite right now.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <TopAppHeader variant="stickyBar" title="Friend Invite" onBackPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        {query.isLoading ? (
          <SkeletonLoader variant="card" count={2} />
        ) : !query.data ? (
          <EmptyState
            title="Invite unavailable"
            message="This invite link may have expired or reached its limit."
            iconName="qr_code_2"
            primaryActionLabel="Explore Pune"
            onPrimaryAction={() => router.replace('/(tabs)/explore')}
          />
        ) : (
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
            <Avatar
              name={query.data.inviter.displayName}
              uri={query.data.inviter.avatarUrl}
              size={80}
            />
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {query.data.inviter.displayName} invited you
            </Text>
            <PillBadge label={query.data.code} tone="secondary" />
            {query.data.activityTitle ? (
              <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Suggested plan: {query.data.activityTitle}
              </Text>
            ) : null}
            <Button
              label={authStatus === 'authenticated' ? 'Accept & Connect' : 'Sign in to accept'}
              fullWidth
              loading={redeem.isPending || authStatus === 'bootstrapping'}
              onPress={() => void handleAccept()}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 24, borderWidth: 1, alignItems: 'center', gap: 12 },
});
