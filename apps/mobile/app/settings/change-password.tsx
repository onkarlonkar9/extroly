import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { authApi } from '../../src/features/auth/api/authApi';
import { isApiClientError } from '../../src/shared/api/types';
import {
  Button,
  OfflineStatusBanner,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function ChangePasswordScreen(): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const isOffline = useNetworkStore(selectIsOffline);
  const showToast = useToastStore((state) => state.showToast);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    setCurrentError(null);
    setFormError(null);
    if (!currentPassword) {
      setCurrentError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setFormError('Your new password must be at least 8 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setFormError('Choose a password different from your current one.');
      return;
    }
    if (isOffline || pending) return;

    setPending(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      showToast({ message: 'Your password was changed.' });
      router.back();
    } catch (error) {
      if (isApiClientError(error) && error.code === 'WRONG_PASSWORD') {
        setCurrentError('That current password is incorrect.');
      } else {
        setFormError('We couldn’t change your password. Check your connection and try again.');
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-settings-change-password"
    >
      <TopAppHeader variant="stickyBar" title="Change Password" onBackPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OfflineStatusBanner
          visible={isOffline}
          message="Connect to the internet to change your password"
        />
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Use a strong password of at least 8 characters. Other devices will be signed out after the
          change.
        </Text>
        <TextInputField
          label="Current password"
          value={currentPassword}
          onChangeText={(value) => {
            setCurrentPassword(value);
            setCurrentError(null);
          }}
          placeholder="Enter your current password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          errorMessage={currentError}
          testID="change-password-current"
        />
        <TextInputField
          label="New password"
          value={newPassword}
          onChangeText={(value) => {
            setNewPassword(value);
            setFormError(null);
          }}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          helperText="Use a password you haven’t used here before."
          testID="change-password-new"
        />
        {formError ? (
          <Text
            accessibilityRole="alert"
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
          >
            {formError}
          </Text>
        ) : null}
        <Button
          label="Save new password"
          fullWidth
          loading={pending}
          disabled={isOffline || !currentPassword || !newPassword}
          onPress={() => void submit()}
          testID="change-password-submit"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6FAFE' },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
});
