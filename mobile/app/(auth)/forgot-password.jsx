import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, Mail, Send } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { z } from 'zod';
import { authApi } from '@/api';
import { normalizeApiError } from '@/api/client';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Card, Header, Input, ScreenContainer, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors, fonts, spacing } = useTheme();
  const [sentEmail, setSentEmail] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async ({ email }) => {
    try {
      await authApi.forgotPassword({ email });
      triggerHaptic('success');
      setSentEmail(email.trim());
    } catch (err) {
      const normalized = normalizeApiError(err);
      showToast.error('Could not send link', normalized.message || 'Please try again in a moment.');
    }
  };

  return (
    <ScreenContainer
      keyboardAware
      header={
        <Header
          title="Reset password"
          subtitle="Nemo AI Account Recovery"
          showBack
          onBack={() =>
            router.canGoBack() ? router.back() : router.replace('/(auth)/login')
          }
        />
      }
      contentContainerStyle={{ gap: spacing.lg }}
    >
      <View style={styles.mascotWrap}>
        <Nemo
          expression={sentEmail ? 'happy' : 'thinking'}
          mood={sentEmail ? 'idle' : 'thinking'}
          size={110}
        />
      </View>

      {sentEmail ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <Card padding={spacing.xl} elevation="md">
            <View style={styles.successBox}>
              <Badge label="LINK SENT" tone="success" dot />
              <CheckCircle2 size={36} color={colors.success} />
              <Text
                variant="h2"
                align="center"
                style={{ fontFamily: fonts.displayBold }}
              >
                Check your inbox
              </Text>
              <Text variant="bodySmall" align="center" muted style={{ lineHeight: 20 }}>
                If an account exists for{' '}
                <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
                  {sentEmail}
                </Text>
                , we have sent password reset instructions.
              </Text>

              <Button
                title="Back to Log In"
                size="lg"
                fullWidth
                leftIcon={<ArrowLeft size={18} color={colors.white} />}
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace('/(auth)/login')
                }
                accessibilityLabel="Back to log in"
                style={{ marginTop: spacing.xs }}
              />
            </View>
          </Card>
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInDown.duration(220)}>
          <Card padding={spacing.xl} elevation="md">
            <View style={{ gap: spacing.base }}>
              <View style={{ gap: 6 }}>
                <Text variant="h3">Forgot your password?</Text>
                <Text variant="bodySmall" muted style={{ lineHeight: 20 }}>
                  Enter the email linked to your Nemo AI account and we will send recovery steps.
                </Text>
              </View>

              <Controller
                control={control}
                name="email"
                render={({ field: { value, onChange } }) => (
                  <Input
                    label="Email address"
                    value={value}
                    onChangeText={onChange}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="send"
                    onSubmitEditing={handleSubmit(onSubmit)}
                    leftIcon={<Mail size={18} color={colors.inkMuted} />}
                    error={errors.email?.message}
                    accessibilityLabel="Email address for password recovery"
                  />
                )}
              />

              <Button
                title="Send Reset Instructions"
                size="lg"
                fullWidth
                loading={isSubmitting}
                rightIcon={<Send size={17} color={colors.white} />}
                onPress={handleSubmit(onSubmit)}
                accessibilityLabel="Send password reset instructions"
              />
            </View>
          </Card>
        </Animated.View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  mascotWrap: {
    alignItems: 'center',
    paddingTop: 6,
  },
  successBox: {
    alignItems: 'center',
    gap: 12,
  },
});
