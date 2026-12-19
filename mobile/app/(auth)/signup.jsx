import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { Lock, Mail, ShieldCheck, User } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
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
  ScreenContainer,
  Text,
  showToast,
} from '@/components/ui';
import { PasswordChecklist } from '@/features/auth';
import { useAuthStore } from '@/store/authStore';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your full name').max(120),
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match yet',
    path: ['confirmPassword'],
  });

export default function SignupScreen() {
  const router = useRouter();
  const { colors, fonts, radius, spacing } = useTheme();
  const reducedMotion = useReducedMotion();
  const signUp = useAuthStore((s) => s.signUp);
  const startGoogleAuth = useAuthStore((s) => s.startGoogleAuth);
  const reactNemo = useNemo((s) => s.react);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [happyBurst, setHappyBurst] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const prevValidRef = useRef(false);
  const hopY = useSharedValue(0);

  const {
    control,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const nameVal = watch('name') || '';
  const emailVal = watch('email') || '';
  const passwordVal = watch('password') || '';
  const confirmVal = watch('confirmPassword') || '';

  const isFormReady =
    nameVal.trim().length >= 2 &&
    /\S+@\S+\.\S+/.test(emailVal.trim()) &&
    passwordVal.length >= 8 &&
    /[A-Za-z]/.test(passwordVal) &&
    /\d/.test(passwordVal) &&
    confirmVal === passwordVal;

  useEffect(() => {
    if (isFormReady && !prevValidRef.current) {
      triggerHaptic('success');
      setHappyBurst(true);
      if (!reducedMotion) {
        hopY.value = withSequence(
          withSpring(-14, { damping: 10, stiffness: 240 }),
          withSpring(0, { damping: 12, stiffness: 180 })
        );
      }
      const timer = setTimeout(() => setHappyBurst(false), 1200);
      prevValidRef.current = true;
      return () => clearTimeout(timer);
    }
    if (!isFormReady) {
      prevValidRef.current = false;
    }
  }, [isFormReady, reducedMotion, hopY]);

  const hopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hopY.value }],
  }));

  const isPasswordFocused =
    focusedField === 'password' || focusedField === 'confirmPassword';
  const nemoExpression = isPasswordFocused
    ? 'sleeping'
    : happyBurst || isFormReady
      ? 'happy'
      : focusedField === 'name' || focusedField === 'email'
        ? 'listening'
        : 'wave';

  const nemoCaption = isPasswordFocused
    ? 'Eyes closed for your privacy while you type your password.'
    : isFormReady
      ? 'Everything looks great! Ready when you are.'
      : focusedField
        ? 'Nemo is listening — almost set up.'
        : 'Set up Nemo AI in under a minute. No bank login needed.';

  const onSubmit = async (values) => {
    try {
      await signUp({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      reactNemo({
        mood: 'celebrate',
        badge: 'WELCOME TO NEMO AI',
        title: 'Account created!',
        subtitle: 'Let us set up your paycheck & goals next.',
        ctaLabel: 'Continue',
        duration: 2100,
      });
    } catch (err) {
      if (err?.code === 'EMAIL_TAKEN') {
        setError('email', {
          type: 'server',
          message: err.message || 'That email is already registered.',
        });
        return;
      }
      if (err?.code === 'WEAK_PASSWORD') {
        setError('password', {
          type: 'server',
          message: err.message || 'Choose a stronger password.',
        });
        return;
      }
      if (err?.code === 'VALIDATION_ERROR' && err?.details?.fieldErrors) {
        const fieldErrs = err.details.fieldErrors;
        if (fieldErrs.name?.[0]) setError('name', { type: 'server', message: fieldErrs.name[0] });
        if (fieldErrs.email?.[0]) setError('email', { type: 'server', message: fieldErrs.email[0] });
        if (fieldErrs.password?.[0]) setError('password', { type: 'server', message: fieldErrs.password[0] });
        return;
      }
      showToast.error('Could not create account', err.message || 'Please check your details and try again.');
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    try {
      const res = await startGoogleAuth();
      if (!res?.cancelled) {
        reactNemo({
          mood: 'celebrate',
          badge: 'GOOGLE CONNECTED',
          title: 'Account ready!',
          subtitle: 'Signed in to Nemo AI with Google.',
          duration: 1900,
        });
      }
    } catch (err) {
      showToast.info('Google Sign-In', err.message || 'Could not start Google Sign-In right now.');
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
          onBack={() =>
            router.canGoBack() ? router.back() : router.replace('/(auth)/login')
          }
          right={<Badge label="Free Plan" tone="accent" />}
        />
      }
      contentContainerStyle={{ gap: spacing.lg }}
    >
      {/* Interactive Nemo Watcher Strip */}
      <Animated.View entering={FadeInDown.duration(200)}>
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
          <Animated.View style={hopStyle}>
            <Nemo
              expression={nemoExpression}
              mood={happyBurst ? 'idle' : 'idle'}
              size={76}
            />
          </Animated.View>
          <View style={styles.companionText}>
            <Text variant="h3">Your money, calmer.</Text>
            <Text variant="bodySmall" muted>
              {nemoCaption}
            </Text>
          </View>
        </View>
      </Animated.View>

      {/* Main Sign Up Card */}
      <Animated.View entering={FadeInDown.delay(50).duration(220)}>
        <Card padding={spacing.lg} elevation="md">
          <View style={{ gap: spacing.md }}>
            <GoogleButton
              title="Sign up with Google"
              loading={googleLoading}
              onPress={handleGoogleSignUp}
              accessibilityLabel="Sign up with Google"
            />

            <Divider label="or with email" />

            <Controller
              control={control}
              name="name"
              render={({ field: { value, onChange } }) => (
                <Input
                  label="Full name"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="words"
                  textContentType="name"
                  returnKeyType="next"
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField((cur) => (cur === 'name' ? null : cur))}
                  onSubmitEditing={() => emailRef.current?.focus()}
                  leftIcon={<User size={18} color={colors.inkMuted} />}
                  error={errors.name?.message}
                  accessibilityLabel="Full name"
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { value, onChange } }) => (
                <Input
                  inputRef={emailRef}
                  label="Email address"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField((cur) => (cur === 'email' ? null : cur))}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  leftIcon={<Mail size={18} color={colors.inkMuted} />}
                  error={errors.email?.message}
                  accessibilityLabel="Email address"
                />
              )}
            />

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
                  textContentType="newPassword"
                  returnKeyType="next"
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField((cur) => (cur === 'password' ? null : cur))}
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  leftIcon={<Lock size={18} color={colors.inkMuted} />}
                  error={errors.password?.message}
                  accessibilityLabel="Create password"
                />
              )}
            />

            <PasswordChecklist password={passwordVal} />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { value, onChange } }) => (
                <Input
                  inputRef={confirmRef}
                  label="Confirm password"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry
                  textContentType="newPassword"
                  returnKeyType="done"
                  onFocus={() => setFocusedField('confirmPassword')}
                  onBlur={() =>
                    setFocusedField((cur) => (cur === 'confirmPassword' ? null : cur))
                  }
                  onSubmitEditing={handleSubmit(onSubmit)}
                  leftIcon={<Lock size={18} color={colors.inkMuted} />}
                  error={errors.confirmPassword?.message}
                  accessibilityLabel="Confirm password"
                />
              )}
            />

            <Button
              title="Create Free Account"
              size="lg"
              fullWidth
              loading={isSubmitting}
              onPress={handleSubmit(onSubmit)}
              accessibilityLabel="Create Free Account"
              style={{ marginTop: spacing.xs }}
            />

            <Text variant="caption" align="center" muted style={styles.termsCopy}>
              By creating an account, you agree to Nemo AI’s{' '}
              <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>
                Terms of Service
              </Text>{' '}
              and{' '}
              <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>
                Privacy Policy
              </Text>
              .
            </Text>

            <View style={styles.trustRow}>
              <ShieldCheck size={15} color={colors.brand} />
              <Text variant="caption" muted>
                Encrypted session tokens stored securely on your device
              </Text>
            </View>
          </View>
        </Card>
      </Animated.View>

      <View style={styles.footer}>
        <Text variant="bodySmall" muted>
          Already have an account?{' '}
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable
            hitSlop={8}
            accessibilityRole="link"
            accessibilityLabel="Log in to existing account"
          >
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
    gap: 12,
    borderWidth: 1,
  },
  companionText: {
    flex: 1,
    gap: 4,
  },
  termsCopy: {
    lineHeight: 18,
    paddingHorizontal: 6,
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
    paddingBottom: 6,
  },
});
