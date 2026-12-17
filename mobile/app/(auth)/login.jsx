import { zodResolver } from '@hookform/resolvers/zod';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowRight, Lock, Mail, Palette, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { z } from 'zod';
import { Nemo } from '@/components/nemo';
import {
  Badge,
  Button,
  Divider,
  GoogleButton,
  Input,
  ScreenContainer,
  Text,
  showToast,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginScreen() {
  const router = useRouter();
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const logIn = useAuthStore((s) => s.logIn);
  const startGoogleAuth = useAuthStore((s) => s.startGoogleAuth);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    try {
      await logIn(values);
      showToast.success('Welcome back!', 'Signed in to Nemo AI.');
    } catch (err) {
      showToast.error('Sign in failed', err.message || 'Check your credentials.');
    }
  };

  const fillDemo = () => {
    triggerHaptic('select');
    setValue('email', 'demo@nemo.app', { shouldValidate: true });
    setValue('password', 'Demo@1234', { shouldValidate: true });
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const res = await startGoogleAuth();
      if (!res?.cancelled) {
        showToast.success('Signed in with Google!', 'Welcome to Nemo AI.');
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
      paddingHorizontal={0}
      contentContainerStyle={styles.scrollBody}
    >
      {/* Editorial Pale-Mint Split Hero */}
      <LinearGradient
        colors={['#E8F7EF', '#F3FBF6', '#FAFBF7']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={[styles.heroBanner, { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }]}
      >
        <View
          style={[
            styles.decorCircle,
            { backgroundColor: 'rgba(63, 166, 107, 0.11)' },
          ]}
        />

        <View style={styles.topRow}>
          <Badge label="Nemo AI" tone="brand" dot />
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              router.push('/(auth)/signup');
            }}
            style={({ pressed }) => [
              styles.switchPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.pill,
                opacity: pressed ? 0.8 : 1,
              },
              shadows.sm,
            ]}
          >
            <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
              Sign up
            </Text>
            <ArrowRight size={13} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.heroSplit}>
          <View style={styles.heroCopy}>
            <Text variant="display" style={styles.heroTitle}>
              {'Welcome\nback.'}
            </Text>
            <Text variant="bodySmall" muted>
              Check your safe-to-spend balance and upcoming bills in seconds.
            </Text>
          </View>
          <View style={styles.heroMascot}>
            <Nemo expression="wave" size={96} />
          </View>
        </View>
      </LinearGradient>

      {/* Clean Elevated Form Sheet */}
      <Animated.View
        entering={FadeInDown.duration(320)}
        style={[
          styles.formPanel,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xxl,
          },
          shadows.md,
        ]}
      >
        <View style={{ gap: spacing.base }}>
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
                label="Password"
                value={value}
                onChangeText={onChange}
                secureTextEntry
                leftIcon={<Lock size={18} color={colors.inkMuted} />}
                error={errors.password?.message}
              />
            )}
          />

          <Button
            title="Log In to Nemo AI"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            style={{ marginTop: spacing.xs }}
          />

          <Divider label="or continue with" />

          <GoogleButton
            title="Continue with Google"
            loading={googleLoading}
            onPress={handleGoogleLogin}
          />

          <Button
            title="Fill Demo User (demo@nemo.app)"
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<Sparkles size={16} color={colors.brand} />}
            onPress={fillDemo}
          />

          <View style={styles.bottomActions}>
            <Pressable
              onPress={() => router.push('/(auth)/signup')}
              hitSlop={8}
            >
              <Text variant="bodySmall" muted>
                New here?{' '}
                <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
                  Create an account
                </Text>
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/dev/design-system')}
              hitSlop={8}
              style={styles.dsLink}
            >
              <Palette size={14} color={colors.inkMuted} />
              <Text variant="caption" muted>
                Design System
              </Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollBody: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingTop: 0,
    paddingBottom: 0,
  },
  heroBanner: {
    paddingTop: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  decorCircle: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 999,
    top: -65,
    right: -45,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  heroSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroCopy: {
    flex: 1,
    gap: 8,
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  heroMascot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  formPanel: {
    flex: 1,
    borderWidth: 1,
    borderBottomWidth: 0,
    marginTop: -12,
  },
  bottomActions: {
    marginTop: 8,
    alignItems: 'center',
    gap: 12,
  },
  dsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
