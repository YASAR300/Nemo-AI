import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/authStore';

export default function RootIndexRedirect() {
  const status = useAuthStore((s) => s.status);
  const hasSeenIntro = useAuthStore((s) => s.hasSeenIntro);

  if (status === 'signedIn') {
    return <Redirect href="/(tabs)" />;
  }
  if (status === 'onboarding') {
    return <Redirect href="/(onboarding)" />;
  }
  return <Redirect href={hasSeenIntro ? '/(auth)/login' : '/(auth)/intro'} />;
}
