import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertCircle, ArrowRight, Brain, Sparkles, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  ZoomIn,
  ZoomOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Button, Text } from '@/components/ui';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Nemo } from './Nemo';
import { CelebrationConfettiShower } from './NemoParticles';

const MOOD_COPY = {
  celebrate: {
    badge: 'NEMO AI • MILESTONE',
    title: 'Woohoo! You did it!',
    subtitle: 'Everything is saved and looking bright. Keep the momentum going!',
    ctaLabel: 'Continue',
  },
  thinking: {
    badge: 'NEMO AI • THINKING',
    title: 'Crunching your numbers...',
    subtitle: 'Give Nemo just a second to line things up cleanly.',
    ctaLabel: 'Got it',
  },
  worried: {
    badge: 'NEMO AI • HEADS UP',
    title: 'Hold on a moment',
    subtitle: 'Let us take another look and fix that cleanly.',
    ctaLabel: 'Okay',
  },
  idle: {
    badge: 'NEMO AI',
    title: 'Hey there!',
    subtitle: 'Nemo is right here whenever you need a hand.',
    ctaLabel: 'Continue',
  },
};

function CelebrationStage({ reactionId, mood, expression, reducedMotion }) {
  const { colors } = useTheme();
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.6);
  const ringRotate = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;

    haloScale.value = 0.94;
    haloScale.value = withRepeat(
      withSequence(
        withTiming(1.09, { duration: 1350, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.94, { duration: 1350, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    haloOpacity.value = 0.72;
    haloOpacity.value = withRepeat(
      withSequence(
        withTiming(0.32, { duration: 1350, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.72, { duration: 1350, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    ringRotate.value = 0;
    ringRotate.value = withRepeat(
      withTiming(360, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );
  }, [reactionId, reducedMotion, haloScale, haloOpacity, ringRotate]);

  const pulseRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  const orbitRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRotate.value}deg` }],
  }));

  const isCelebrate = mood === 'celebrate';
  const isWorried = mood === 'worried';

  const stageBg = isWorried ? colors.warningSoft : colors.brandSoft;
  const ringBorder = isWorried ? 'rgba(245, 165, 36, 0.34)' : 'rgba(63, 166, 107, 0.28)';
  const outerPulseColor = isWorried ? 'rgba(245, 165, 36, 0.16)' : 'rgba(63, 166, 107, 0.16)';

  return (
    <View style={styles.stageWrap}>
      {!reducedMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.pulseHalo, { backgroundColor: outerPulseColor }, pulseRingStyle]}
        />
      ) : null}

      <View style={[styles.medallion, { backgroundColor: stageBg, borderColor: ringBorder }]}>
        {isCelebrate && !reducedMotion ? (
          <Animated.View pointerEvents="none" style={[styles.orbitGlintLayer, orbitRingStyle]}>
            <View style={[styles.glintDot, styles.glintTop, { backgroundColor: colors.accent }]} />
            <View style={[styles.glintDot, styles.glintRight, { backgroundColor: colors.brand }]} />
            <View style={[styles.glintDot, styles.glintBottom, { backgroundColor: colors.blush }]} />
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.mascotWrap}>
        <Nemo
          key={reactionId}
          expression={expression}
          mood={mood}
          size={134}
          interactive={false}
        />
      </View>
    </View>
  );
}

function CountdownBar({ duration, color, trackColor }) {
  const widthPct = useSharedValue(100);

  useEffect(() => {
    if (!duration || duration <= 0) return;
    widthPct.value = 100;
    widthPct.value = withTiming(0, { duration, easing: Easing.linear });
  }, [duration, widthPct]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  if (!duration || duration <= 0) return null;

  return (
    <View style={[styles.progressTrack, { backgroundColor: trackColor }]}>
      <Animated.View style={[styles.progressFill, { backgroundColor: color }, barStyle]} />
    </View>
  );
}

/**
 * Global Nemo celebratory & reaction overlay rendered in root layout.
 */
export function NemoGlobalOverlay() {
  const { colors, fonts, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const activeReaction = useNemo((s) => s.activeReaction);
  const dismiss = useNemo((s) => s.dismiss);

  if (!activeReaction) return null;

  const mood = activeReaction.mood || 'celebrate';
  const defaults = MOOD_COPY[mood] || MOOD_COPY.celebrate;

  const badgeText = activeReaction.badge || defaults.badge;
  const headlineText = activeReaction.title || activeReaction.message || defaults.title;
  const subtitleText =
    activeReaction.subtitle ||
    (activeReaction.title && activeReaction.message ? activeReaction.message : defaults.subtitle);
  const ctaLabel = activeReaction.ctaLabel || defaults.ctaLabel;

  const isCelebrate = mood === 'celebrate';
  const isWorried = mood === 'worried';

  const gradientColors = isWorried
    ? [colors.warningSoft, colors.background, colors.surface]
    : ['#E4F6EC', '#FAFBF7', '#FFFFFF'];

  const pillBg = isWorried ? colors.warningSoft : colors.brandSoft;
  const pillBorder = isWorried ? '#F8D49A' : '#CBE8D6';
  const pillTextColor = isWorried ? '#945B0A' : colors.brandDark;

  const BadgeIcon = isWorried ? AlertCircle : mood === 'thinking' ? Brain : Sparkles;

  const handleActionPress = () => {
    triggerHaptic('tap');
    const callback = activeReaction.onAction;
    dismiss();
    callback?.();
  };

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(180)}
      style={styles.root}
    >
      <BlurView intensity={26} tint="light" style={StyleSheet.absoluteFillObject} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(18, 55, 42, 0.28)' }]} />

      {isCelebrate && !reducedMotion ? (
        <CelebrationConfettiShower triggerKey={activeReaction.id} />
      ) : null}

      <Pressable style={styles.backdropPress} onPress={dismiss}>
        <Animated.View
          entering={reducedMotion ? FadeIn.duration(180) : ZoomIn.springify().damping(15).stiffness(160)}
          exiting={reducedMotion ? FadeOut.duration(150) : ZoomOut.duration(150)}
          style={styles.cardOuter}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.card,
              shadows.lg,
              {
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.65 }}
              style={styles.cardGradient}
            >
              <Pressable
                onPress={dismiss}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close celebration"
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <X size={16} color={colors.inkMuted} strokeWidth={2.3} />
              </Pressable>

              <CelebrationStage
                reactionId={activeReaction.id}
                mood={mood}
                expression={activeReaction.expression}
                reducedMotion={reducedMotion}
              />

              <Animated.View
                entering={reducedMotion ? undefined : FadeInDown.delay(70).duration(240)}
                style={[styles.pill, { backgroundColor: pillBg, borderColor: pillBorder }]}
              >
                <BadgeIcon size={13} color={pillTextColor} strokeWidth={2.3} />
                <Text
                  variant="caption"
                  style={[
                    styles.pillText,
                    { color: pillTextColor, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {badgeText}
                </Text>
              </Animated.View>

              <Animated.View
                entering={reducedMotion ? undefined : FadeInDown.delay(120).duration(260)}
                style={styles.copyWrap}
              >
                <Text
                  variant="h1"
                  align="center"
                  style={[
                    styles.headline,
                    { color: colors.ink, fontFamily: fonts.displayBold },
                  ]}
                >
                  {headlineText}
                </Text>

                {subtitleText ? (
                  <Text
                    variant="bodySmall"
                    align="center"
                    color={colors.inkMuted}
                    style={[styles.subtitle, { fontFamily: fonts.body }]}
                  >
                    {subtitleText}
                  </Text>
                ) : null}
              </Animated.View>

              <Animated.View
                entering={reducedMotion ? undefined : FadeInDown.delay(170).duration(260)}
                style={styles.ctaWrap}
              >
                <Button
                  title={ctaLabel}
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={handleActionPress}
                  rightIcon={<ArrowRight size={18} color={colors.white} strokeWidth={2.2} />}
                />
              </Animated.View>
            </LinearGradient>

            <CountdownBar
              key={activeReaction.id}
              duration={activeReaction.duration}
              color={isWorried ? colors.warning : colors.brand}
              trackColor={colors.surfaceMuted}
            />
          </Pressable>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
  },
  backdropPress: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    zIndex: 5,
  },
  cardOuter: {
    width: '100%',
    maxWidth: 356,
  },
  card: {
    borderRadius: 32,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardGradient: {
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  stageWrap: {
    width: 192,
    height: 164,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  pulseHalo: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 999,
  },
  medallion: {
    position: 'absolute',
    width: 144,
    height: 144,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitGlintLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  glintDot: {
    position: 'absolute',
    borderRadius: 999,
  },
  glintTop: {
    width: 9,
    height: 9,
    top: -4.5,
    left: '50%',
    marginLeft: -4.5,
  },
  glintRight: {
    width: 7,
    height: 7,
    right: 10,
    bottom: 18,
  },
  glintBottom: {
    width: 8,
    height: 8,
    left: 12,
    bottom: 16,
  },
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 12,
  },
  pillText: {
    fontSize: 11,
    letterSpacing: 0.9,
  },
  copyWrap: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 22,
  },
  headline: {
    fontSize: 24,
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 276,
  },
  ctaWrap: {
    width: '100%',
  },
  progressTrack: {
    width: '100%',
    height: 4,
  },
  progressFill: {
    height: '100%',
    borderTopRightRadius: 999,
    borderBottomRightRadius: 999,
  },
});
