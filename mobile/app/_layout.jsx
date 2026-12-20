import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Sora_500Medium, Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { SplashScreen, Stack, useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { LogBox, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient, setupQueryManagers } from '@/api';
import { GlobalErrorBoundary } from '@/components/feedback/GlobalErrorBoundary';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { NemoGlobalOverlay } from '@/components/nemo';
import { Toaster, showToast } from '@/components/ui';
import { AnimatedSplash } from '@/features/auth';
import { NemoForegroundBanner } from '@/features/notifications/NemoForegroundBanner';
import { useNotificationSchedulerSync } from '@/hooks/useNotificationSchedulerSync';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider, useTheme } from '@/theme';
import { attachNotificationListeners, resolveNotificationRoute } from '@/utils/notifications';
import { parseOAuthCallbackUrl } from '@/utils/oauthCallback';

if (__DEV__) {
  const IGNORED_DEV_WARNINGS = [
    '[Reanimated] Dependencies should only be used on the web and are always ignored on native',
    'SafeAreaView has been deprecated',
  ];
  LogBox.ignoreLogs(IGNORED_DEV_WARNINGS);

  // Suppress third-party library noise from expo-router / keyboard-controller / bottom-sheet
  if (!global.__nemoWarnFilterInstalled) {
    global.__nemoWarnFilterInstalled = true;
    const origWarn = console.warn;
    console.warn = (...args) => {
      if (
        typeof args[0] === 'string' &&
        IGNORED_DEV_WARNINGS.some((needle) => args[0].includes(needle))
      ) {
        return;
      }
      origWarn(...args);
    };
  }
}

SplashScreen.preventAutoHideAsync().catch(() => {});

function RouteGuard({ children }) {
  const router = useRouter();
  const segments = useSegments();
  const globalParams = useGlobalSearchParams();
  const status = useAuthStore((s) => s.status);
  const isBootstrapped = useAuthStore((s) => s.isBootstrapped);
  const hasSeenIntro = useAuthStore((s) => s.hasSeenIntro);

  useEffect(() => {
    if (!isBootstrapped || status === 'loading') return;

    const rootSegment = segments[0];
    if (rootSegment === 'dev') return;

    const inAuth = rootSegment === '(auth)';
    const inOnboarding = rootSegment === '(onboarding)';
    const inTabs = rootSegment === '(tabs)';
    const inStatement = rootSegment === 'statement';
    const inChat = rootSegment === 'chat';
    const inNotifications = rootSegment === 'notifications';
    const inSettings = rootSegment === 'settings';
    const inVoiceOnboarding = inOnboarding && segments[1] === 'voice';
    const inEditOnboarding = inOnboarding && globalParams?.edit === '1';

    if (status === 'signedOut' && !inAuth) {
      router.replace(hasSeenIntro ? '/(auth)/login' : '/(auth)/intro');
    } else if (status === 'onboarding' && !inOnboarding && !inStatement) {
      router.replace('/(onboarding)');
    } else if (
      status === 'signedIn' &&
      !inTabs &&
      !inStatement &&
      !inChat &&
      !inNotifications &&
      !inSettings &&
      !inVoiceOnboarding &&
      !inEditOnboarding
    ) {
      router.replace('/(tabs)');
    }
  }, [isBootstrapped, status, hasSeenIntro, segments, globalParams?.edit, router]);

  return children;
}

function NotificationBridge({ children }) {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const [fgBanner, setFgBanner] = useState(null);

  useNotificationSchedulerSync();

  useEffect(() => {
    const detach = attachNotificationListeners({
      onForegroundNotification: (notif) => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        setFgBanner(notif);
      },
      onTapNotification: (data) => {
        if (useAuthStore.getState().status === 'signedOut') return;
        const target = resolveNotificationRoute(data);
        router.push(target);
      },
    });
    return detach;
  }, [router]);

  return (
    <>
      {children}
      {status !== 'signedOut' ? (
        <NemoForegroundBanner
          notification={fgBanner}
          onDismiss={() => setFgBanner(null)}
          onPress={(notif) => {
            setFgBanner(null);
            const target = resolveNotificationRoute(notif?.data || {});
            router.push(target);
          }}
        />
      ) : null}
    </>
  );
}

function AppShell() {
  const { colors, mode } = useTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const completeSupabaseGoogleAuth = useAuthStore((s) => s.completeSupabaseGoogleAuth);
  const completeOAuthTokens = useAuthStore((s) => s.completeOAuthTokens);
  const isBootstrapped = useAuthStore((s) => s.isBootstrapped);
  const [splashDone, setSplashDone] = useState(false);
  const lastHandledUrlRef = useRef(null);

  const [fontsLoaded, fontError] = useFonts({
    Sora_500Medium,
    Sora_600SemiBold,
    Sora_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    bootstrap();
    const teardownManagers = setupQueryManagers();

    const handleDeepLink = (url) => {
      if (!url || lastHandledUrlRef.current === url) return;
      if (!url.includes('auth/google')) return;
      const parsed = parseOAuthCallbackUrl(url);
      if (!parsed) return;

      if (parsed.error_description || parsed.error) {
        lastHandledUrlRef.current = url;
        showToast.error('Google Sign-In failed', parsed.error_description || parsed.error);
        return;
      }

      if (parsed.access_token) {
        lastHandledUrlRef.current = url;
        completeSupabaseGoogleAuth({ supabaseAccessToken: parsed.access_token })
          .then(() => showToast.success('Signed in with Google!'))
          .catch((err) =>
            showToast.error('Google Sign-In failed', err?.message || 'Verification failed.')
          );
        return;
      }

      if (parsed.accessToken && parsed.refreshToken) {
        lastHandledUrlRef.current = url;
        completeOAuthTokens({
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken,
        })
          .then(() => showToast.success('Signed in with Google!'))
          .catch(() => showToast.error('Google Sign-In failed', 'Please try again.'));
      }
    };

    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const linkSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));

    return () => {
      linkSub.remove();
      teardownManagers();
    };
  }, [bootstrap, completeSupabaseGoogleAuth, completeOAuthTokens]);

  const appReady = (fontsLoaded || Boolean(fontError)) && isBootstrapped;

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  if (!appReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.background }]}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <BottomSheetModalProvider>
            <QueryClientProvider client={queryClient}>
              <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
              <NotificationBridge>
                {splashDone ? (
                  <RouteGuard>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        contentStyle: { backgroundColor: colors.background },
                        animation: 'fade_from_bottom',
                      }}
                    />
                  </RouteGuard>
                ) : null}
              </NotificationBridge>
              <OfflineBanner />
              <NemoGlobalOverlay />
              <Toaster />
              {!splashDone ? (
                <AnimatedSplash onFinish={() => setSplashDone(true)} />
              ) : null}
            </QueryClientProvider>
          </BottomSheetModalProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <GlobalErrorBoundary>
      <ThemeProvider>
        <AppShell />
      </ThemeProvider>
    </GlobalErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
