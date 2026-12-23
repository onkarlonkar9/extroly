import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import {
  Stack,
  useGlobalSearchParams,
  usePathname,
  useRouter,
  useSegments,
  type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAuthRedirect } from '../src/features/auth/routing';
import { bootstrapSession, clearLocalSession } from '../src/features/auth/session';
import { useAuthStore } from '../src/features/auth/store/authStore';
import { appQueryClient, queryPersistOptions } from '../src/shared/api/queryClient';
import { OfflineStatusBanner } from '../src/shared/components/OfflineStatusBanner';
import { RootErrorBoundary } from '../src/shared/components/RootErrorBoundary';
import { ToastBanner } from '../src/shared/components/ToastBanner';
import { ConfirmDialog } from '../src/shared/components/ConfirmDialog';
import { StartupSplash } from '../src/features/auth/components/StartupSplash';
import {
  selectIsOffline,
  startNetworkMonitoring,
  useNetworkStore,
} from '../src/shared/store/networkStore';
import { useToastStore } from '../src/shared/store/toastStore';
import { EXTROLY_FONTS, ThemeProvider, useTheme } from '../src/shared/theme';
import { usePushAndDeepLinks } from '../src/shared/hooks/usePushAndDeepLinks';
import { PrePermissionModal } from '../src/features/notifications/components/PrePermissionModal';
import { WebSocketProvider } from '../src/shared/components/WebSocketProvider';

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
  const { tab: rawTab } = useGlobalSearchParams<{ tab?: string | string[] }>();
  const tab = Array.isArray(rawTab) ? rawTab[0] : rawTab;
  const resumablePath =
    (pathname === '/connections' && tab === 'received') ||
    (pathname.endsWith('/participants') && tab === 'requests')
      ? `${pathname}?tab=${tab}`
      : pathname;
  const router = useRouter();
  const segmentKey = segments.slice(0, 2).join('/');

  useEffect(() => {
    const decision = resolveAuthRedirect({
      status,
      segments: segmentKey ? segmentKey.split('/') : [],
      pathname: resumablePath,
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
  return (
    <StartupSplash
      error={bootstrapError}
      onRetry={() => void bootstrapSession()}
      onSignOut={() => void clearLocalSession()}
      testID="bootstrap-recovery"
    />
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

function AccountStandingNotice(): React.JSX.Element | null {
  const notice = useAuthStore((state) => state.accountStandingNotice);
  const setNotice = useAuthStore((state) => state.setAccountStandingNotice);
  if (!notice) return null;
  return (
    <ConfirmDialog
      visible
      title="Account suspended"
      message={notice}
      confirmLabel="Understood"
      onConfirm={() => setNotice(null)}
      onCancel={() => setNotice(null)}
      testID="account-suspended-dialog"
    />
  );
}

function RootNotificationBridge(): React.JSX.Element {
  const { promptVisible, enabling, enablePush, dismissPrompt } = usePushAndDeepLinks();
  return (
    <PrePermissionModal
      visible={promptVisible}
      loading={enabling}
      onEnable={() => void enablePush()}
      onDismiss={dismissPrompt}
    />
  );
}

function ThemeStatusBar(): React.JSX.Element {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout(): React.JSX.Element | null {
  const [fontsLoaded, fontError] = useFonts({
    ...EXTROLY_FONTS,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const status = useAuthStore((state) => state.status);
  const [splashHidden, setSplashHidden] = useState(false);
  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    // Tests and returning sessions may preset a resolved status; only cold starts hydrate.
    if (useAuthStore.getState().status === 'bootstrapping') {
      void bootstrapSession();
    }
  }, []);

  useEffect(() => startNetworkMonitoring(), []);

  useEffect(() => {
    if (fontsReady && !splashHidden) {
      setSplashHidden(true);
      SplashScreen.hideAsync().catch(() => {
        // Ignore splash dismissal race in headless/test runs.
      });
    }
  }, [fontsReady, splashHidden]);

  // Keep the native splash up until fonts load. The branded React splash stays visible while
  // SecureStore and `/auth/me` are checked.
  if (!fontsReady) {
    return null;
  }

  if (status === 'bootstrapping') {
    return (
      <GestureHandlerRootView style={styles.gestureRoot}>
        <ThemeProvider fontsLoaded={fontsLoaded && !fontError}>
          <RootErrorBoundary>
            <SafeAreaProvider>
              <StatusBar style="light" />
              <BootstrapRecoveryScreen />
            </SafeAreaProvider>
          </RootErrorBoundary>
        </ThemeProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <ThemeProvider fontsLoaded={fontsLoaded && !fontError}>
        <RootErrorBoundary>
          <SafeAreaProvider>
          <PersistQueryClientProvider client={appQueryClient} persistOptions={queryPersistOptions}>
            <ThemeStatusBar />
            <AuthRouteGate />
            <WebSocketProvider />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/index" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/edit" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/participants" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/recap" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/check-in" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/directions" options={{ headerShown: false }} />
              <Stack.Screen name="activities/[id]/review" options={{ headerShown: false }} />
              <Stack.Screen
                name="activities/create"
                options={{ headerShown: false, presentation: 'modal' }}
              />
              <Stack.Screen name="bookings/index" options={{ headerShown: false }} />
              <Stack.Screen name="bookings/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="explore/categories" options={{ headerShown: false }} />
              <Stack.Screen name="inbox/index" options={{ headerShown: false }} />
              <Stack.Screen
                name="chat/new"
                options={{ headerShown: false, presentation: 'modal' }}
              />
              <Stack.Screen name="chat/[threadId]/index" options={{ headerShown: false }} />
              <Stack.Screen name="chat/[threadId]/details" options={{ headerShown: false }} />
              <Stack.Screen name="collections/index" options={{ headerShown: false }} />
              <Stack.Screen name="collections/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="people/search" options={{ headerShown: false }} />
              <Stack.Screen name="people/[userId]" options={{ headerShown: false }} />
              <Stack.Screen name="connections/index" options={{ headerShown: false }} />
              <Stack.Screen name="communities/index" options={{ headerShown: false }} />
              <Stack.Screen name="communities/create" options={{ headerShown: false }} />
              <Stack.Screen name="communities/edit" options={{ headerShown: false }} />
              <Stack.Screen name="communities/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="experiences/index" options={{ headerShown: false }} />
              <Stack.Screen name="experiences/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="host/dashboard" options={{ headerShown: false }} />
              <Stack.Screen name="host/experiences/create" options={{ headerShown: false }} />
              <Stack.Screen name="host/schedules" options={{ headerShown: false }} />
              <Stack.Screen name="host/guests/[activityId]" options={{ headerShown: false }} />
              <Stack.Screen name="host/earnings" options={{ headerShown: false }} />
              <Stack.Screen name="host/payout-settings" options={{ headerShown: false }} />
              <Stack.Screen name="host/[hostId]" options={{ headerShown: false }} />
              <Stack.Screen name="invites/index" options={{ headerShown: false }} />
              <Stack.Screen name="invites/rewards" options={{ headerShown: false }} />
              <Stack.Screen name="invites/[code]" options={{ headerShown: false }} />
              <Stack.Screen name="invite/[code]" options={{ headerShown: false }} />
              <Stack.Screen name="profile/edit" options={{ headerShown: false }} />
              <Stack.Screen name="profile/my-activities" options={{ headerShown: false }} />
              <Stack.Screen name="profile/reviews" options={{ headerShown: false }} />
              <Stack.Screen name="saved/index" options={{ headerShown: false }} />
              <Stack.Screen name="safety/index" options={{ headerShown: false }} />
              <Stack.Screen name="safety/blocked-users" options={{ headerShown: false }} />
              <Stack.Screen name="safety/emergency" options={{ headerShown: false }} />
              <Stack.Screen name="safety/meet-safely" options={{ headerShown: false }} />
              <Stack.Screen
                name="safety/check-in/[activityId]"
                options={{ headerShown: false }}
              />
              <Stack.Screen name="safety/moderation-status" options={{ headerShown: false }} />
              <Stack.Screen name="safety/report" options={{ headerShown: false }} />
              <Stack.Screen name="settings/index" options={{ headerShown: false }} />
              <Stack.Screen name="settings/appearance" options={{ headerShown: false }} />
              <Stack.Screen name="settings/active-sessions" options={{ headerShown: false }} />
              <Stack.Screen name="settings/about" options={{ headerShown: false }} />
              <Stack.Screen name="settings/notifications" options={{ headerShown: false }} />
              <Stack.Screen name="settings/privacy" options={{ headerShown: false }} />
              <Stack.Screen name="settings/change-password" options={{ headerShown: false }} />
              <Stack.Screen name="settings/delete-account" options={{ headerShown: false }} />
              <Stack.Screen name="settings/help" options={{ headerShown: false }} />
              <Stack.Screen name="settings/support" options={{ headerShown: false }} />
              <Stack.Screen name="spontaneous/index" options={{ headerShown: false }} />
              <Stack.Screen name="spontaneous/quick-plan" options={{ headerShown: false }} />
              <Stack.Screen name="verification/index" options={{ headerShown: false }} />
              <Stack.Screen name="notifications/index" options={{ headerShown: false }} />
              <Stack.Screen
                name="notifications/reminder/[activityId]"
                options={{ headerShown: false }}
              />
            </Stack>
            <SessionExpiredNotice />
            <AccountStandingNotice />
            <RootNotificationBridge />
            <GlobalOfflineBanner />
            <GlobalToast />
          </PersistQueryClientProvider>
        </SafeAreaProvider>
      </RootErrorBoundary>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  offlineOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 60,
  },
});
