import React, { useCallback, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';
import Constants, { AppOwnership } from 'expo-constants';
import { useRouter } from 'expo-router';
import { establishSession } from '../session';
import { useGoogleOAuthMutation } from '../hooks/useAuthMutations';
import { useAuthStore } from '../store/authStore';
import { isApiClientError } from '../../../shared/api/types';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { GoogleMark } from './GoogleMark';

interface GoogleOAuthButtonProps {
  mode: 'sign-in' | 'sign-up';
  signupDetails?: {
    dob: string | null;
    acceptedTerms: boolean;
    safetyGuidelinesAccepted: boolean;
    weeklyDigestOptIn: boolean;
  };
  onBeforeSignUp?: () => boolean;
  disabled?: boolean;
  testID?: string;
}

interface GoogleOAuthFlowProps {
  onComplete: (idToken: string) => void;
  onError: (message: string) => void;
  onDismiss: () => void;
}

const validGoogleClientId = (clientId: string | undefined): boolean =>
  Boolean(clientId && /^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId));

export function GoogleOAuthButton({
  mode,
  signupDetails,
  onBeforeSignUp,
  disabled = false,
  testID = 'google-oauth-button',
}: GoogleOAuthButtonProps): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  const googleAuth = useGoogleOAuthMutation();
  const dismissSessionExpiredNotice = useAuthStore((state) => state.dismissSessionExpiredNotice);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [GoogleOAuthFlow, setGoogleOAuthFlow] = useState<ComponentType<GoogleOAuthFlowProps> | null>(
    null,
  );
  const isExpoGo = Constants.appOwnership === AppOwnership.Expo;
  const hasNitroModules = Platform.OS === 'web'
    ? true
    : Boolean(TurboModuleRegistry.get('NitroModules'));
  const nativeModuleMissing = Platform.OS !== 'web' && !hasNitroModules;
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

  const completeGoogleSignIn = useCallback(
    async (idToken: string) => {
      setSheetError('');
      try {
        const signupInput =
          mode === 'sign-up'
            ? {
                ...(signupDetails?.dob ? { dob: signupDetails.dob } : {}),
                ...(signupDetails?.acceptedTerms ? { acceptedTerms: true as const } : {}),
                ...(signupDetails?.safetyGuidelinesAccepted
                  ? { safetyGuidelinesAccepted: true as const }
                  : {}),
                ...(signupDetails
                  ? { weeklyDigestOptIn: signupDetails.weeklyDigestOptIn }
                  : {}),
              }
            : {};
        const session = await googleAuth.mutateAsync({ idToken, ...signupInput });
        await establishSession(session);
        dismissSessionExpiredNotice();
        setSheetVisible(false);
        router.replace(session.nextRoute);
      } catch (error) {
        if (
          mode === 'sign-in' &&
          isApiClientError(error) &&
          error.code === 'GOOGLE_OAUTH_SIGNUP_REQUIRED'
        ) {
          setSheetVisible(false);
          router.replace('/(auth)/sign-up');
          return;
        }
        const msg = isApiClientError(error)
          ? error.message
          : 'Google sign-in is unavailable right now. Please try email instead.';
        setSheetError(msg);
        setSheetVisible(true);
      }
    },
    [googleAuth, dismissSessionExpiredNotice, router, mode, signupDetails],
  );

  const handleGoogleButtonPress = useCallback(async () => {
    setSheetError('');
    if (mode === 'sign-up' && onBeforeSignUp && !onBeforeSignUp()) return;
    if (isExpoGo || nativeModuleMissing) {
      const msg = isExpoGo
        ? 'Google sign-in requires the Extroly development app. Expo Go does not include the native Google sign-in module.'
        : 'This installed Extroly app does not include the native Google sign-in module. Install the latest Extroly development build, then reload this app.';
      setSheetError(msg);
      setSheetVisible(true);
      return;
    }

    const clientIdsConfigured =
      validGoogleClientId(webClientId) &&
      (Platform.OS === 'android'
        ? validGoogleClientId(androidClientId)
        : Platform.OS === 'ios'
          ? validGoogleClientId(iosClientId)
          : true);
    if (!clientIdsConfigured) {
      const platformClientName =
        Platform.OS === 'android' ? 'Android and Web' : Platform.OS === 'ios' ? 'iOS and Web' : 'Web';
      const msg = `Google sign-in needs valid ${platformClientName} OAuth client IDs in apps/mobile/.env.`;
      setSheetError(msg);
      setSheetVisible(true);
      return;
    }

    try {
      const module =
        Platform.OS === 'web'
          ? await import('./GoogleOAuthWebFlow')
          : await import('./GoogleOAuthNativeFlow');
      setGoogleOAuthFlow(() => module.default);
    } catch (error) {
      const msg =
        error instanceof Error
          ? 'Automatic Google sign-in requires a rebuilt development client.'
          : 'Google sign-in could not be opened.';
      setSheetError(msg);
      setSheetVisible(true);
    }
  }, [
    mode,
    onBeforeSignUp,
    isExpoGo,
    nativeModuleMissing,
    webClientId,
    androidClientId,
    iosClientId,
  ]);

  const handleNativeComplete = useCallback(
    (idToken: string) => {
      setGoogleOAuthFlow(null);
      void completeGoogleSignIn(idToken);
    },
    [completeGoogleSignIn],
  );

  const handleNativeError = useCallback(
    (message: string) => {
      setGoogleOAuthFlow(null);
      setSheetError(message);
      setSheetVisible(true);
    },
    [],
  );

  const handleNativeDismiss = useCallback(() => {
    setGoogleOAuthFlow(null);
  }, []);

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
        customIcon={<GoogleMark />}
        fullWidth
        disabled={disabled}
        loading={googleAuth.isPending}
        onPress={() => void handleGoogleButtonPress()}
        testID={testID}
      />

      {GoogleOAuthFlow ? (
        <GoogleOAuthFlow
          onComplete={handleNativeComplete}
          onError={handleNativeError}
          onDismiss={handleNativeDismiss}
        />
      ) : null}

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title={
          isExpoGo || nativeModuleMissing
            ? 'Google sign-in needs Extroly'
            : mode === 'sign-up'
              ? 'Sign up with Google'
              : 'Sign in with Google'
        }
      >
        <View style={styles.sheetForm}>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {isExpoGo
              ? 'Install and open the Extroly development app to use Google sign-in. The native Google sign-in module cannot run in Expo Go.'
              : nativeModuleMissing
                ? 'Install the latest Extroly development build, then open it and connect to Metro. The installed app is missing the native Google sign-in module.'
              : 'Google sign-in could not be started. Please try again.'}
          </Text>
          {sheetError && !isExpoGo && !nativeModuleMissing ? (
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
              {sheetError}
            </Text>
          ) : null}
          <Button
            label="Close"
            fullWidth
            onPress={() => setSheetVisible(false)}
            testID="google-oauth-close"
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
