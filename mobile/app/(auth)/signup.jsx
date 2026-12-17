import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { Check, Lock, Mail, ShieldCheck, User, X } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { z } from 'zod';
import { Nemo } from '@/components/nemo';
import {
  Badge,
  Button,
  Card,
  Divider,
  GoogleButton,
  Header,
  Input,
  ProgressBar,
  ScreenContainer,
  Text,
  showToast,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Za-z]/, 'Must contain at least one letter')
    .regex(/\d/, 'Must contain at least one number'),
});

function PasswordRulePill({ met, label }) {
  const { colors, fonts, radius } = useTheme();
  return (
    <View
      style={[
        styles.rulePill,
        {
          backgroundColor: met ? colors.brandSoft : colors.dangerSoft,
          borderRadius: radius.pill,
          borderColor: met ? colors.brand : colors.danger,
        },
      ]}
    >
      {met ? (
        <Check size={12} color={colors.brand} strokeWidth={2.8} />
      ) : (
        <X size={12} color={colors.danger} strokeWidth={2.8} />
      )}
      <Text
        variant="caption"
        style={{
          fontFamily: met ? fonts.bodyBold : fonts.bodyMedium,
          color: met ? colors.ink : colors.danger,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function SignupScreen() {
  const { colors, fonts, radius, spacing } = useTheme();
  const signUp = useAuthStore((s) => s.signUp);
  const startGoogleAuth = useAuthStore((s) => s.startGoogleAuth);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const passwordVal = watch('password') || '';
  const showPasswordRules = passwordVal.length > 0;
  const hasLen = passwordVal.length >= 8;
  const hasLetter = /[A-Za-z]/.test(passwordVal);
  const hasNumber = /\d/.test(passwordVal);
  const strength = ([hasLen, hasLetter, hasNumber].filter(Boolean).length) / 3;

  const onSubmit = async (values) => {
    try {
      await signUp(values);
      showToast.success('Account created!', 'Let us set up your paycheck baseline.');
    } catch (err) {
      showToast.error('Sign up failed', err.message || 'Could not create account.');
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    try {
      const res = await startGoogleAuth();
      if (!res?.cancelled) {
        showToast.success('Account ready!', 'Signed in to Nemo AI with Google.');
      }
    } catch (err) {
      showToast.info('Google Sign-In', err.message || 'Could not start Google Sign-In.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <ScreenContainer
      keyboardAware
      header={
        <Header
          title="Create Account"
          showBack
          right={<Badge label="Free Plan" tone="accent" />}
        />
      }
      contentContainerStyle={{ gap: spacing.lg }}
    >
      <Animated.View entering={FadeInUp.duration(280)}>
        <View
          style={[
            styles.companionStrip,
            {
              backgroundColor: colors.brandSoft,
              borderRadius: radius.lg,
              borderColor: colors.border,
              padding: spacing.base,
            },
          ]}
        >
          <Nemo expression="happy" size={70} />
          <View style={styles.companionText}>
            <Text variant="h3">Your money, calmer.</Text>
            <Text variant="bodySmall" muted>
              Set up Nemo AI in under a minute. No bank login required to start.
            </Text>
          </View>
        </View>
      </Animated.View>

      <Card padding={spacing.lg} elevation="md">
        <View style={{ gap: spacing.md }}>
          <GoogleButton
            title="Sign up with Google"
            loading={googleLoading}
            onPress={handleGoogleSignUp}
          />

          <Divider label="or with email" />

          <Controller
            control={control}
            name="name"
            render={({ field: { value, onChange } }) => (
              <Input
                label="What should Nemo call you?"
                value={value}
                onChangeText={onChange}
                leftIcon={<User size={18} color={colors.inkMuted} />}
                error={errors.name?.message}
              />
            )}
          />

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
                leftIcon={<Mail size={18} color={colors.inkMuted} />}
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { value, onChange } }) => (
              <Input
                label="Create password"
                value={value}
                onChangeText={onChange}
                secureTextEntry
                leftIcon={<Lock size={18} color={colors.inkMuted} />}
                error={errors.password?.message}
              />
            )}
          />

          {/* Show strength bar and Cross/Check pills ONLY after user starts entering a password */}
          {showPasswordRules ? (
            <Animated.View entering={FadeIn.duration(180)} style={{ gap: 8 }}>
              <ProgressBar
                progress={strength}
                height={6}
                color={strength === 1 ? colors.success : colors.warning}
              />
              <View style={styles.rulesRow}>
                <PasswordRulePill met={hasLen} label="8+ chars" />
                <PasswordRulePill met={hasLetter} label="1 letter" />
                <PasswordRulePill met={hasNumber} label="1 number" />
              </View>
            </Animated.View>
          ) : null}

          <Button
            title="Create Free Account"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            style={{ marginTop: spacing.xs }}
          />

          <View style={styles.trustRow}>
            <ShieldCheck size={15} color={colors.brand} />
            <Text variant="caption" muted>
              Encrypted session tokens stored securely on your device
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.footer}>
        <Text variant="bodySmall" muted>
          Already have an account?{' '}
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable hitSlop={8}>
            <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
              Log in
            </Text>
          </Pressable>
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  companionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
  },
  companionText: {
    flex: 1,
    gap: 4,
  },
  rulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
