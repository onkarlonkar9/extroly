import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { establishSession } from '../session';
import { useGoogleOAuthMutation } from '../hooks/useAuthMutations';
import { useAuthStore } from '../store/authStore';
import { isApiClientError } from '../../../shared/api/types';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { TextInputField } from '../../../shared/components/TextInputField';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface GoogleOAuthButtonProps {
  mode: 'sign-in' | 'sign-up';
  disabled?: boolean;
  onError?: (message: string) => void;
  testID?: string;
}

/**
 * Shared "Continue with Google" CTA + verification sheet wired to `POST /auth/oauth/google`.
 * Supports Google ID token verification in production and Google Workspace / dev credentials in local tests.
 */
export function GoogleOAuthButton({
  mode,
  disabled = false,
  onError,
  testID = 'google-oauth-button',
}: GoogleOAuthButtonProps): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  const googleAuth = useGoogleOAuthMutation();
  const dismissSessionExpiredNotice = useAuthStore((state) => state.dismissSessionExpiredNotice);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [idToken, setIdToken] = useState('');
  const [sheetError, setSheetError] = useState('');

  const handleContinue = async () => {
    setSheetError('');
    const trimmedEmail = email.trim();
    const trimmedToken = idToken.trim();
    if (!trimmedToken && !trimmedEmail) {
      setSheetError('Enter your Google email address or Google ID token.');
      return;
    }
    try {
      const session = await googleAuth.mutateAsync({
        ...(trimmedToken ? { idToken: trimmedToken } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
      });
      await establishSession(session);
      dismissSessionExpiredNotice();
      setSheetVisible(false);
      router.replace(session.nextRoute);
    } catch (error) {
      const msg = isApiClientError(error)
        ? error.message
        : 'Google sign-in is unavailable right now. Please try email instead.';
      setSheetError(msg);
      onError?.(msg);
    }
  };

  return (
    <>
      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          OR CONTINUE WITH EMAIL
        </Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
      </View>

      <Button
        label="Continue with Google"
        variant="secondary"
        iconName="passkey"
        fullWidth
        disabled={disabled}
        loading={googleAuth.isPending}
        onPress={() => {
          setSheetError('');
          setSheetVisible(true);
        }}
        testID={testID}
      />

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title={mode === 'sign-up' ? 'Sign up with Google' : 'Sign in with Google'}
      >
        <View style={styles.sheetForm}>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Connect your verified Google identity to access your Extroly Pune account.
          </Text>
          <TextInputField
            label="Google email"
            placeholder="aarav.pune@gmail.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            testID="google-oauth-email"
          />
          {mode === 'sign-up' ? (
            <TextInputField
              label="Display name (optional)"
              placeholder="Aarav Kulkarni"
              value={fullName}
              onChangeText={setFullName}
              testID="google-oauth-name"
            />
          ) : null}
          <TextInputField
            label="Google ID token (optional in local dev)"
            placeholder="Paste ID token or leave blank in dev mode"
            value={idToken}
            onChangeText={setIdToken}
            autoCapitalize="none"
            autoCorrect={false}
            testID="google-oauth-token"
          />
          {sheetError ? (
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
              {sheetError}
            </Text>
          ) : null}
          <Button
            label={mode === 'sign-up' ? 'Create account with Google' : 'Continue with Google'}
            fullWidth
            loading={googleAuth.isPending}
            onPress={() => void handleContinue()}
            testID="google-oauth-submit"
          />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  sheetForm: {
    gap: 14,
    paddingBottom: 12,
  },
});
