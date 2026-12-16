import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { NemoLoader } from '@/components/nemo';
import { ScreenContainer, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { parseOAuthCallbackUrl } from '@/utils/oauthCallback';

export default function GoogleOAuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const linkedUrl = Linking.useURL();
  const handledRef = useRef(false);

  const completeSupabaseGoogleAuth = useAuthStore((s) => s.completeSupabaseGoogleAuth);
  const completeOAuthTokens = useAuthStore((s) => s.completeOAuthTokens);

  useEffect(() => {
    if (handledRef.current) return;

    const webHashUrl =
      Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null;
    const parsed = parseOAuthCallbackUrl(linkedUrl || webHashUrl);

    const errorDesc =
      parsed?.error_description ||
      parsed?.error ||
      (typeof params.error_description === 'string' ? params.error_description : '') ||
      (typeof params.error === 'string' ? params.error : '');

    if (errorDesc) {
      handledRef.current = true;
      showToast.error('Google Sign-In failed', errorDesc);
      router.replace('/(auth)/login');
      return;
    }

    const supabaseAccessToken =
      parsed?.access_token ||
      (typeof params.access_token === 'string' ? params.access_token : '');

    const directAccessToken =
      parsed?.accessToken ||
      (typeof params.accessToken === 'string' ? params.accessToken : '');
    const directRefreshToken =
      parsed?.refreshToken ||
      (typeof params.refreshToken === 'string' ? params.refreshToken : '');

    if (supabaseAccessToken) {
      handledRef.current = true;
      completeSupabaseGoogleAuth({ supabaseAccessToken })
        .then(() => {
          showToast.success('Signed in with Google!');
        })
        .catch((err) => {
          showToast.error('Google Sign-In failed', err?.message || 'Could not verify Google session.');
          router.replace('/(auth)/login');
        });
      return;
    }

    if (directAccessToken && directRefreshToken) {
      handledRef.current = true;
      completeOAuthTokens({ accessToken: directAccessToken, refreshToken: directRefreshToken })
        .then(() => {
          showToast.success('Signed in with Google!');
        })
        .catch(() => {
          showToast.error('Google Sign-In failed', 'Please try signing in again.');
          router.replace('/(auth)/login');
        });
    }
  }, [
    linkedUrl,
    params.access_token,
    params.accessToken,
    params.refreshToken,
    params.error,
    params.error_description,
    completeSupabaseGoogleAuth,
    completeOAuthTokens,
    router,
  ]);

  return (
    <ScreenContainer scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <NemoLoader messages={['Finishing your Google Sign-In...']} />
      </View>
    </ScreenContainer>
  );
}
