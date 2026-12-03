import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { IconButton } from '../../src/shared/components/IconButton';
import {
  SafetyCard,
  SafetyLinkRow,
  SafetyScreenFrame,
  SafetySectionTitle,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { useAuthStore } from '../../src/features/auth/store/authStore';

export default function SafetyCentreScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const emailVerified = useAuthStore((state) => state.userMeta?.emailVerified === true);

  return (
    <SafetyScreenFrame
      title="Safety Centre"
      rightSlot={
        <IconButton
          iconName="settings"
          accessibilityLabel="Open settings"
          surface="neutral"
          onPress={() => router.push('/settings')}
        />
      }
    >
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.secondaryContainer, borderRadius: radii.xl },
        ]}
      >
        <Text
          style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSecondaryContainer }]}
        >
          Real-world plans, built on trust
        </Text>
        <Text
          style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSecondaryContainer }]}
        >
          Meet with confidence. You choose what to share and who to meet.
        </Text>
        <View style={[styles.verifiedPill, { backgroundColor: colors.surfaceContainerLowest }]}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            {emailVerified ? '✓ Email Verified' : 'Email not verified'}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.emergencyBanner,
          { backgroundColor: colors.errorContainer, borderRadius: radii.xl },
        ]}
      >
        <View style={styles.bannerCopy}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onErrorContainer }]}>
            Need help right now?
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}>
            Emergency contacts are available even when you’re offline.
          </Text>
        </View>
        <IconButton
          iconName="arrow_forward"
          accessibilityLabel="Open emergency helplines"
          surface="neutral"
          onPress={() => router.push('/safety/emergency' as Href)}
        />
      </View>

      <SafetySectionTitle>Before you meet</SafetySectionTitle>
      <SafetyCard>
        <SafetyLinkRow
          title="Identity & Host Verification"
          subtitle="Verify your identity to unlock host trust badges"
          iconName="verified_user"
          onPress={() => router.push('/verification' as Href)}
        />
        <SafetyLinkRow
          title="Meet Safely Guide"
          subtitle="Simple steps for a more comfortable meetup"
          iconName="shield"
          onPress={() => router.push('/safety/meet-safely' as Href)}
        />
        <SafetyLinkRow
          title="Safety tips"
          subtitle="Keep your plan and conversations in your control"
          iconName="help"
          onPress={() => router.push('/safety/meet-safely' as Href)}
        />
      </SafetyCard>

      <SafetySectionTitle>Report & account safety</SafetySectionTitle>
      <SafetyCard>
        <SafetyLinkRow
          title="Report a serious incident"
          subtitle="Get emergency help or report an offline incident"
          iconName="flag"
          onPress={() => router.push('/safety/emergency' as Href)}
        />
        <SafetyLinkRow
          title="Report a member or plan"
          subtitle="Open the member profile or plan to attach your report"
          iconName="flag"
          onPress={() => router.push('/safety/report' as Href)}
        />
        <SafetyLinkRow
          title="Moderation status"
          subtitle="See updates on reports you have submitted"
          iconName="schedule"
          onPress={() => router.push('/safety/moderation-status' as Href)}
        />
        <SafetyLinkRow
          title="Blocked users"
          subtitle="Manage people you have blocked"
          iconName="block"
          onPress={() => router.push('/safety/blocked-users' as Href)}
        />
      </SafetyCard>
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 10 },
  verifiedPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  emergencyBanner: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerCopy: { flex: 1, gap: 4 },
});
