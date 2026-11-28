import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack, usePathname, useRouter, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAuthRedirect } from '../src/features/auth/routing';
import { bootstrapSession, clearLocalSession } from '../src/features/auth/session';
import { useAuthStore } from '../src/features/auth/store/authStore';
import { appQueryClient, queryPersistOptions } from '../src/shared/api/queryClient';
import { EmptyState } from '../src/shared/components/EmptyState';
import { OfflineStatusBanner } from '../src/shared/components/OfflineStatusBanner';
import { RootErrorBoundary } from '../src/shared/components/RootErrorBoundary';
import { ToastBanner } from '../src/shared/components/ToastBanner';
import {
  selectIsOffline,
  startNetworkMonitoring,
  useNetworkStore,
} from '../src/shared/store/networkStore';
import { useToastStore } from '../src/shared/store/toastStore';
import { EXTROLY_FONTS, ThemeProvider, useTheme } from '../src/shared/theme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore duplicate calls during Fast Refresh or unit tests.
});

/** Clearance above the floating bottom tab bar for global toasts. */
const TOAST_TAB_BAR_CLEARANCE = 88;

/** Root auth gate (APP_FLOW §2.2): protects (auth), (onboarding), (tabs) and resumes deep links. */
function AuthRouteGate(): null {
  const status = useAuthStore((state) => state.status);
  const pendingDeepLinkPath = useAuthStore((state) => state.pendingDeepLinkPath);
  const setPendingDeepLinkPath = useAuthStore((state) => state.setPendingDeepLinkPath);
  const segments: readonly string[] = useSegments();
  const pathname = usePathname();
  const router = useRouter();
  const segmentKey = segments.slice(0, 2).join('/');

  useEffect(() => {
    const decision = resolveAuthRedirect({
      status,
      segments: segmentKey ? segmentKey.split('/') : [],
      pathname,
      pendingDeepLinkPath,
    });
    if (decision.stashPath) {
      setPendingDeepLinkPath(decision.stashPath);
    } else if (decision.clearPending) {
      setPendingDeepLinkPath(null);
    }
    if (decision.redirectTo) {
      router.replace(decision.redirectTo as Href);
    }
  }, [status, segmentKey, pathname, pendingDeepLinkPath, setPendingDeepLinkPath, router]);

  return null;
}

/** Shown when a stored session could not be hydrated (offline, timeout, 5xx) instead of logging out. */
function BootstrapRecoveryScreen(): React.JSX.Element {
  const bootstrapError = useAuthStore((state) => state.bootstrapError);
  const { colors } = useTheme();
  const retrying = bootstrapError === null;

  return (
    <View
      style={[styles.recovery, { backgroundColor: colors.background }]}
      testID="bootstrap-recovery"
    >
      <EmptyState
        illustration="empty_offline"
        title={retrying ? 'Reconnecting…' : "Couldn't reach EXTROLY"}
        message={
          retrying
            ? 'Restoring your session.'
            : (bootstrapError?.message ?? 'Check your connection and try again.')
        }
        primaryActionLabel={retrying ? undefined : 'Retry'}
        onPrimaryAction={
          retrying
            ? undefined
            : () => {
                void bootstrapSession();
              }
        }
        secondaryActionLabel={retrying ? undefined : 'Sign out'}
        onSecondaryAction={
          retrying
            ? undefined
            : () => {
                void clearLocalSession();
              }
        }
      />
    </View>
  );
}

function GlobalOfflineBanner(): React.JSX.Element | null {
  const isOffline = useNetworkStore(selectIsOffline);
  const insets = useSafeAreaInsets();

  if (!isOffline) {
    return null;
  }
  return (
    <View pointerEvents="none" style={[styles.offlineOverlay, { top: insets.top }]}>
      <OfflineStatusBanner visible />
    </View>
  );
}

function GlobalToast(): React.JSX.Element {
  const toast = useToastStore((state) => state.current);
  const dismissToast = useToastStore((state) => state.dismissToast);
  const insets = useSafeAreaInsets();
  const toastId = toast?.id;
  const onDismiss = useCallback(() => dismissToast(toastId), [dismissToast, toastId]);

  return (
    <ToastBanner
      visible={toast !== null}
      message={toast?.message ?? ''}
      actionLabel={toast?.actionLabel}
      onActionPress={toast?.onActionPress}
      durationMs={toast?.durationMs}
      onDismiss={onDismiss}
      bottomOffset={insets.bottom + TOAST_TAB_BAR_CLEARANCE}
    />
  );
}

/** Announces a rejected refresh once; Sign In (TASK-012) can also read the notice. */
function SessionExpiredNotice(): null {
  const sessionExpired = useAuthStore((state) => state.sessionExpiredNotice);
  const showToast = useToastStore((state) => state.showToast);

  useEffect(() => {
    if (sessionExpired) {
      showToast({ message: 'Your session expired. Please sign in again.' });
    }
  }, [sessionExpired, showToast]);

  return null;
}

export default function RootLayout(): React.JSX.Element | null {
  const [fontsLoaded, fontError] = useFonts(EXTROLY_FONTS);
  const status = useAuthStore((state) => state.status);
  const bootstrapError = useAuthStore((state) => state.bootstrapError);
  const [splashHidden, setSplashHidden] = useState(false);
  const fontsReady = fontsLoaded || Boolean(fontError);
  const sessionResolved = status !== 'bootstrapping' || bootstrapError !== null;

  useEffect(() => {
    // Tests and returning sessions may preset a resolved status; only cold starts hydrate.
    if (useAuthStore.getState().status === 'bootstrapping') {
      void bootstrapSession();
    }
  }, []);

  useEffect(() => startNetworkMonitoring(), []);

  useEffect(() => {
    if (fontsReady && sessionResolved && !splashHidden) {
      setSplashHidden(true);
      SplashScreen.hideAsync().catch(() => {
        // Ignore splash dismissal race in headless/test runs.
      });
    }
  }, [fontsReady, sessionResolved, splashHidden]);

  // Keep the native splash up until fonts load and the first session check settles.
  if (!fontsReady || (!splashHidden && !sessionResolved)) {
    return null;
  }

  return (
    <RootErrorBoundary>
      <ThemeProvider fontsLoaded={fontsLoaded && !fontError}>
        <SafeAreaProvider>
          <PersistQueryClientProvider client={appQueryClient} persistOptions={queryPersistOptions}>
            <StatusBar style="dark" />
            {status === 'bootstrapping' ? (
              <BootstrapRecoveryScreen />
            ) : (
              <>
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
              </>
            )}
            <SessionExpiredNotice />
            <GlobalOfflineBanner />
            <GlobalToast />
          </PersistQueryClientProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  recovery: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  offlineOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 60,
  },
});
