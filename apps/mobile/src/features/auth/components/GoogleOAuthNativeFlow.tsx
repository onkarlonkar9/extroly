import { useEffect } from 'react';
import { Platform } from 'react-native';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';

interface GoogleOAuthNativeFlowProps {
  onComplete: (idToken: string) => void;
  onError: (message: string) => void;
  onDismiss: () => void;
}

let configuredClientIds = '';

export default function GoogleOAuthNativeFlow({
  onComplete,
  onError,
  onDismiss,
}: GoogleOAuthNativeFlowProps): null {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

  useEffect(() => {
    let mounted = true;

    const signIn = async (): Promise<void> => {
      if (!webClientId || !/^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(webClientId)) {
        onError('Add a real Google Web OAuth client ID to apps/mobile/.env and rebuild the app.');
        return;
      }
      if (
        Platform.OS === 'ios' &&
        (!iosClientId || !/^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(iosClientId))
      ) {
        onError('Add a real Google iOS OAuth client ID to apps/mobile/.env and rebuild the app.');
        return;
      }

      try {
        const clientKey = `${webClientId}:${Platform.OS === 'ios' ? iosClientId : ''}`;
        if (configuredClientIds !== clientKey) {
          GoogleOneTapSignIn.configure({
            webClientId,
            ...(Platform.OS === 'ios' ? { iosClientId } : {}),
            scopes: ['openid', 'profile', 'email'],
          });
          configuredClientIds = clientKey;
        }

        await GoogleOneTapSignIn.checkPlayServices();
        let response = await GoogleOneTapSignIn.signIn();
        if (isNoSavedCredentialFoundResponse(response)) {
          response = await GoogleOneTapSignIn.createAccount();
        }
        if (isNoSavedCredentialFoundResponse(response)) {
          response = await GoogleOneTapSignIn.presentExplicitSignIn();
        }
        if (!mounted) return;

        if (isSuccessResponse(response)) {
          if (response.data.idToken) {
            onComplete(response.data.idToken);
          } else {
            onError('Google did not return an ID token. Check the Web OAuth client configuration.');
          }
        } else if (isCancelledResponse(response)) {
          onDismiss();
        } else {
          onError('Google could not find an account for this app. Try again or choose another account.');
        }
      } catch (error) {
        if (!mounted) return;
        const message = error instanceof Error ? error.message : '';
        if (message.includes('DEVELOPER_ERROR')) {
          onError(
            'Google rejected this app configuration. Confirm the Android package and signing SHA-1 in Google Cloud, and use a Web client ID here.',
          );
        } else if (message.includes('PLAY_SERVICES_NOT_AVAILABLE')) {
          onError('Update Google Play services on this device, then try again.');
        } else {
          onError('Google sign-in could not be completed. Check your connection and try again.');
        }
      }
    };

    void signIn();
    return () => {
      mounted = false;
    };
  }, [webClientId, iosClientId, onComplete, onDismiss, onError]);

  return null;
}
