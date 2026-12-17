import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { onboardingApi } from '@/api';
import { Nemo, NemoBubble } from '@/components/nemo';
import { Badge, Button, Card, Input, ScreenContainer, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';

export default function OnboardingPlaceholderScreen() {
  const { spacing } = useTheme();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const logOut = useAuthStore((s) => s.logOut);
  const reactNemo = useNemo((s) => s.react);

  const [occupation, setOccupation] = useState(profile?.occupation || '');
  const [submitting, setSubmitting] = useState(false);

  const handleComplete = async () => {
    setSubmitting(true);
    try {
      const data = await onboardingApi.complete({
        mode: 'manual',
        profile: occupation.trim() ? { occupation: occupation.trim() } : undefined,
      });
      setProfile(data.profile);
      reactNemo({
        mood: 'celebrate',
        badge: 'ONBOARDING COMPLETE',
        title: 'You are all set!',
        subtitle: 'Your Nemo AI profile is ready. Let us take a look at your money flow.',
        ctaLabel: 'Enter Nemo AI',
      });
    } catch (err) {
      showToast.error('Onboarding error', err.message || 'Could not complete onboarding.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware contentContainerStyle={{ gap: spacing.lg }}>
      <View style={styles.hero}>
        <Badge label={`Onboarding • Step ${profile?.onboardingStep ?? 0}`} tone="brand" />
        <Nemo expression="listening" size={104} />
        <NemoBubble
          tail="top"
          text={`Hi ${user?.name || 'there'}! Full manual & voice onboarding arrives next. Complete this temporary step to enter the main app.`}
        />
      </View>

      <Card padding={spacing.lg} elevation="md">
        <View style={{ gap: spacing.md }}>
          <Text variant="h3">Quick Starter Info</Text>
          <Input
            label="Occupation (optional)"
            value={occupation}
            onChangeText={setOccupation}
            placeholder="e.g. Software Engineer"
          />
          <Button
            title="Finish Onboarding & Enter App"
            fullWidth
            loading={submitting}
            onPress={handleComplete}
          />
          <Button title="Log Out" variant="ghost" fullWidth onPress={logOut} />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 10,
  },
});
