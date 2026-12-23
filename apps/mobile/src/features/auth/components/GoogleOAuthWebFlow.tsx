import { useEffect } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { useAuthRequest } from 'expo-auth-session/providers/google';

interface GoogleOAuthWebFlowProps {
  onComplete: (idToken: string) => void;
  onError: (message: string) => void;
  onDismiss: () => void;
}

WebBrowser.maybeCompleteAuthSession();

export default function GoogleOAuthWebFlow({
  onComplete,
  onError,
  onDismiss,
}: GoogleOAuthWebFlowProps): null {
  const [request, response, promptAsync] = useAuthRequest({
    clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    scopes: ['openid', 'profile', 'email'],
    responseType: 'id_token',
    extraParams: { prompt: 'select_account' },
  });

  useEffect(() => {
    if (!request) return;
    void promptAsync().catch(() => {
      onError('Google sign-in could not be opened. Please try again.');
    });
  }, [request, promptAsync, onError]);

  useEffect(() => {
    if (!response) return;
    if (response.type === 'success') {
      const idToken = response.authentication?.idToken ?? response.params.id_token;
      if (idToken) {
        onComplete(idToken);
      } else {
        onError('Google did not return an ID token. Please try again.');
      }
    } else if (response.type === 'error') {
      onError('Google sign-in could not be completed. Please try again.');
    } else {
      onDismiss();
    }
  }, [response, onComplete, onError, onDismiss]);

  return null;
}
