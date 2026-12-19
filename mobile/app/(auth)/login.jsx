import { zodResolver } from '@hookform/resolvers/zod';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowRight, Lock, Mail, Palette, Sparkles } from 'lucide-react-native';
import { useRef, useState } from 'react';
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
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Please enter your password'),
});

export default function LoginScreen() {
  const router = useRouter();
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const logIn = useAuthStore((s) => s.logIn);
  const startGoogleAuth = useAuthStore((s) => s.startGoogleAuth);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [worriedUntil, setWorriedUntil] = useState(false);
  const passwordRef = useRef(null);
  const worriedTimerRef = useRef(null);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const triggerWorriedNemo = () => {
    setWorriedUntil(true);
    clearTimeout(worriedTimerRef.current);
    worriedTimerRef.current = setTimeout(() => setWorriedUntil(false), 2600);
  };

  const onSubmit = async (values) => {
    try {
      await logIn(values);
      triggerHaptic('success');
      showToast.success('Welcome back!', 'Signed in to Nemo AI.');
    } catch (err) {
      triggerHaptic('error');
      triggerWorriedNemo();

      if (err?.code === 'INVALID_CREDENTIALS' || err?.status === 401) {
        setError('password', {
          type: 'server',
          message: 'That email and password did not match. Please try again.',
        });
        showToast.error('Check your details', 'Email or password looks incorrect.');
        return;
      }

      showToast.error('Could not sign in', err.message || 'Please try again in a moment.');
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
        triggerHaptic('success');
        showToast.success('Signed in with Google!', 'Welcome to Nemo AI.');
      }
    } catch (err) {
      triggerWorriedNemo();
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
      <View>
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
              accessibilityRole="button"
              accessibilityLabel="Switch to Sign up"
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
              <Nemo
                expression={worriedUntil ? 'worried' : 'wave'}
                mood={worriedUntil ? 'worried' : 'idle'}
                size={96}
              />
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Clean Elevated Form Sheet */}
      <Animated.View
        entering={FadeInDown.duration(220)}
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
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                leftIcon={<Mail size={18} color={colors.inkMuted} />}
                error={errors.email?.message}
                accessibilityLabel="Email address"
              />
            )}
          />

          <View style={{ gap: 6 }}>
            <Controller
              control={control}
              name="password"
              render={({ field: { value, onChange } }) => (
                <Input
                  inputRef={passwordRef}
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit(onSubmit)}
                  leftIcon={<Lock size={18} color={colors.inkMuted} />}
                  error={errors.password?.message}
                  accessibilityLabel="Password"
                />
              )}
            />

            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                router.push('/(auth)/forgot-password');
              }}
              hitSlop={8}
              accessibilityRole="link"
              accessibilityLabel="Forgot password"
              style={styles.forgotLink}
            >
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
                Forgot password?
              </Text>
            </Pressable>
          </View>

          <Button
            title="Log In to Nemo AI"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            accessibilityLabel="Log In to Nemo AI"
            style={{ marginTop: spacing.xs }}
          />

          <Divider label="or continue with" />

          <GoogleButton
            title="Continue with Google"
            loading={googleLoading}
            onPress={handleGoogleLogin}
            accessibilityLabel="Continue with Google"
          />

          {__DEV__ ? (
            <Button
              title="Use demo account"
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<Sparkles size={16} color={colors.brand} />}
              onPress={fillDemo}
              accessibilityLabel="Fill demo account credentials"
            />
          ) : null}

          <View style={styles.bottomActions}>
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                router.push('/(auth)/signup');
              }}
              hitSlop={8}
              accessibilityRole="link"
              accessibilityLabel="New here? Create an account"
            >
              <Text variant="bodySmall" muted>
                New here?{' '}
                <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
                  Create an account
                </Text>
              </Text>
            </Pressable>

            {__DEV__ ? (
              <View style={styles.devLinksRow}>
                <Pressable
                  onPress={() => router.push('/(auth)/intro')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Preview Intro Carousel"
                  style={styles.dsLink}
                >
                  <Sparkles size={14} color={colors.inkMuted} />
                  <Text variant="caption" muted>
                    Preview Intro
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => router.push('/dev/design-system')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Open Design System showcase"
                  style={styles.dsLink}
                >
                  <Palette size={14} color={colors.inkMuted} />
                  <Text variant="caption" muted>
                    Design System
                  </Text>
                </Pressable>
              </View>
            ) : null}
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
  forgotLink: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  bottomActions: {
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  devLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  dsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
