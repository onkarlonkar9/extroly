import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { LegalSheet, type LegalDocument } from '../../src/features/auth/components/LegalSheet';
import { logout } from '../../src/features/auth/session';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { usePushTokenStore } from '../../src/features/notifications/store/pushTokenStore';
import { BottomSheet, Button, ConfirmDialog, TopAppHeader } from '../../src/shared/components';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import {
  SettingsActionRow,
  SettingsGroup,
} from '../../src/features/settings/components/SettingsPrimitives';

type LegalSheetPage = LegalDocument | 'help' | 'legal';

export default function SettingsScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const user = useAuthStore((state) => state.userMeta);
  const showToast = useToastStore((state) => state.showToast);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [legalPage, setLegalPage] = useState<LegalSheetPage | null>(null);

  const confirmLogout = async () => {
    if (logoutPending) return;
    setLogoutPending(true);
    try {
      const pushToken = usePushTokenStore.getState().expoToken ?? undefined;
      await logout({ pushToken });
      setLogoutVisible(false);
      router.replace('/(auth)/sign-in');
    } finally {
      setLogoutPending(false);
    }
  };

  const openSupportEmail = async () => {
    try {
      await Linking.openURL('mailto:support@coreopsinsights.space');
    } catch {
      showToast({ message: 'Email support@coreopsinsights.space for help.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-SET-01">
      <TopAppHeader
        variant="stickyBar"
        title="Settings"
        onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SettingsGroup label="PREFERENCES">
          <SettingsActionRow
            icon="notifications"
            title="Notifications"
            subtitle="Choose which updates reach you"
            onPress={() => router.push('/settings/notifications' as Href)}
            testID="settings-notifications"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="palette"
            title="Appearance"
            subtitle="Light, Dark, or match system theme"
            onPress={() => router.push('/settings/appearance' as Href)}
            testID="settings-appearance"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="location_on"
            title="Location & Privacy"
            subtitle="Neighborhood, radius, and profile visibility"
            onPress={() => router.push('/settings/privacy' as Href)}
            testID="settings-location-privacy"
          />
        </SettingsGroup>

        <SettingsGroup label="ACCOUNT SECURITY">
          <View style={styles.staticRow} testID="settings-verified-email">
            <View
              style={[
                styles.iconWell,
                { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
              ]}
            >
              <AppIcon name="verified" size={20} color={colors.primary} />
            </View>
            <View style={styles.rowCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Email address
              </Text>
              <Text
                numberOfLines={1}
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {user?.email ?? 'Your private account email'}
              </Text>
            </View>
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
              {user?.emailVerified ? 'Verified' : 'Not verified'}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="lock"
            title="Change Password"
            subtitle="Update your sign-in password"
            onPress={() => router.push('/settings/change-password' as Href)}
            testID="settings-change-password"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="smartphone"
            title="Active Sessions"
            subtitle="View signed-in devices & revoke sessions"
            onPress={() => router.push('/settings/active-sessions' as Href)}
            testID="settings-active-sessions"
          />
        </SettingsGroup>

        <SettingsGroup label="SAFETY & SUPPORT">
          <SettingsActionRow
            icon="shield"
            title="Safety Centre"
            subtitle="Meetup guidance, reports, and blocked users"
            onPress={() => router.push('/safety')}
            testID="settings-safety-centre"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="menu_book"
            title="Community Guidelines"
            onPress={() => setLegalPage('guidelines')}
            testID="settings-guidelines"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="help"
            title="Help / FAQ / Contact Support"
            onPress={() => setLegalPage('help')}
            testID="settings-help"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="verified"
            title="Terms & Privacy Policy"
            onPress={() => setLegalPage('legal')}
            testID="settings-terms-privacy"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="info"
            title="About EXTROLY"
            subtitle="Pune Edition · Version & mission"
            onPress={() => router.push('/settings/about' as Href)}
            testID="settings-about"
          />
        </SettingsGroup>

        <SettingsGroup label="YOUR ACCOUNT">
          <SettingsActionRow
            icon="logout"
            title="Log out"
            subtitle="Sign out on this device"
            onPress={() => setLogoutVisible(true)}
            testID="settings-logout"
          />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <SettingsActionRow
            icon="delete"
            title="Delete account"
            subtitle="Schedule permanent account deletion"
            destructive
            onPress={() => router.push('/settings/delete-account' as Href)}
            testID="settings-delete-account"
          />
        </SettingsGroup>
      </ScrollView>

      <ConfirmDialog
        visible={logoutVisible}
        title="Log out?"
        message="You can sign in again whenever you’re ready. Your local session and saved cache will be cleared."
        confirmLabel="Log out"
        destructive
        loading={logoutPending}
        onCancel={() => setLogoutVisible(false)}
        onConfirm={() => void confirmLogout()}
        testID="settings-logout-confirm"
      />
      <LegalSheet
        document={legalPage === 'help' || legalPage === 'legal' ? null : legalPage}
        onClose={() => setLegalPage(null)}
      />
      <BottomSheet
        visible={legalPage === 'help'}
        title="Help & FAQs"
        onClose={() => setLegalPage(null)}
        testID="settings-help-sheet"
      >
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Use the Safety Centre to report a concern. You can change your profile visibility or
          schedule account deletion in Settings.
        </Text>
        <Button
          label="Email support"
          variant="secondary"
          fullWidth
          onPress={() => void openSupportEmail()}
        />
        <Button label="Done" fullWidth onPress={() => setLegalPage(null)} />
      </BottomSheet>
      <BottomSheet
        visible={legalPage === 'legal'}
        title="Legal information"
        onClose={() => setLegalPage(null)}
        testID="settings-legal-sheet"
      >
        <Button
          label="Terms of Service"
          variant="secondary"
          fullWidth
          onPress={() => setLegalPage('terms')}
        />
        <Button
          label="Privacy Policy"
          variant="secondary"
          fullWidth
          onPress={() => setLegalPage('privacy')}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 20, padding: 16, paddingBottom: 32 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 62 },
  staticRow: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWell: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
});
