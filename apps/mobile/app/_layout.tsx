import React, { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  resolveAuthRedirectHref,
  useAuthSessionStore,
} from '../src/features/auth/store/authSession.store';
import { createAppQueryClient } from '../src/shared/api/queryClient';
import { RootErrorBoundary } from '../src/shared/components/RootErrorBoundary';
import { EXTROLY_FONTS, ThemeProvider } from '../src/shared/theme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore duplicate calls during Fast Refresh or unit tests.
});

function AuthRouteGate(): null {
  const status = useAuthSessionStore((state) => state.status);
  const segments: readonly string[] = useSegments();
  const router = useRouter();
  const segmentKey = segments.slice(0, 2).join('/');

  useEffect(() => {
    const redirectHref = resolveAuthRedirectHref(status, segmentKey ? segmentKey.split('/') : []);
    if (redirectHref) {
      router.replace(redirectHref as Href);
    }
  }, [status, segmentKey, router]);

  return null;
}

export default function RootLayout(): React.JSX.Element | null {
  const [queryClient] = useState(() => createAppQueryClient());
  const [fontsLoaded, fontError] = useFonts(EXTROLY_FONTS);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {
        // Ignore splash dismissal race in headless/test runs.
      });
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <RootErrorBoundary>
      <ThemeProvider fontsLoaded={fontsLoaded && !fontError}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <StatusBar style="dark" />
            <AuthRouteGate />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/index" options={{ headerShown: false }} />
              <Stack.Screen
                name="activities/create"
                options={{ headerShown: false, presentation: 'modal' }}
              />
              <Stack.Screen name="chat/[threadId]" options={{ headerShown: false }} />
              <Stack.Screen name="communities/index" options={{ headerShown: false }} />
              <Stack.Screen name="safety/index" options={{ headerShown: false }} />
              <Stack.Screen name="settings/index" options={{ headerShown: false }} />
            </Stack>
          </QueryClientProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </RootErrorBoundary>
  );
}
