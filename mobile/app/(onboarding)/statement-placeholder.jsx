import { Redirect } from 'expo-router';

export default function StatementOnboardingRedirect() {
  return <Redirect href="/statement/upload?from=onboarding" />;
}
