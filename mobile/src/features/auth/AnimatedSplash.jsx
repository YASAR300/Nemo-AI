import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Nemo } from '@/components/nemo';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { SkiaAmbientBlobs } from './SkiaAmbientBlobs';

const WORDMARK_LETTERS = [
  { char: 'n', accent: false },
  { char: 'e', accent: false },
  { char: 'm', accent: false },
  { char: 'o', accent: false },
  { char: ' ', accent: false },
  { char: 'a', accent: true },
  { char: 'i', accent: true },
];

const COINS = [
  { angleDeg: -150, dist: 98, delay: 430, size: 28 },
  { angleDeg: -112, dist: 106, delay: 475, size: 24 },
  { angleDeg: -68, dist: 106, delay: 515, size: 30 },
  { angleDeg: -30, dist: 98, delay: 555, size: 24 },
  { angleDeg: 162, dist: 94, delay: 595, size: 26 },
  { angleDeg: 18, dist: 94, delay: 630, size: 22 },
];

const GoldCoin = memo(function GoldCoin({ angleDeg, dist, delay, size, reducedMotion }) {
  const { colors } = useTheme();
  const progress = useSharedValue(0);
  const rad = (angleDeg * Math.PI) / 180;

  useEffect(() => {
    if (reducedMotion) return;
    progress.value = withDelay(
      delay,
      withSpring(1, { damping: 12, stiffness: 180, mass: 0.7 })
    );
  }, [delay, reducedMotion, progress]);

  const style = useAnimatedStyle(() => {
    const x = Math.cos(rad) * dist * progress.value;
    const y = Math.sin(rad) * dist * progress.value - Math.sin(progress.value * Math.PI) * 14;
    const scale = Math.max(0.01, progress.value);
    const opacity = progress.value > 0.04 ? 1 : 0;
    return {
      opacity,
      transform: [{ translateX: x }, { translateY: y }, { scale }],
    };
  });

  if (reducedMotion) return null;

  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[
        styles.coin,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.accent,
          borderColor: '#D99F14',
        },
        style,
      ]}
    >
      <View style={[styles.coinInnerRim, { borderColor: '#FCE69B' }]}>
        <Text
          style={{
            fontSize: Math.round(size * 0.44),
            lineHeight: Math.round(size * 0.52),
            fontWeight: '800',
            color: '#6A4700',
          }}
        >
          ₹
        </Text>
      </View>
    </Animated.View>
  );
});

const LetterReveal = memo(function LetterReveal({ char, accent, index, reducedMotion }) {
  const { colors, fonts } = useTheme();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    progress.value = withDelay(
      720 + index * 50,
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })
    );
  }, [index, reducedMotion, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 10 }],
  }));

  if (char === ' ') {
    return <View style={{ width: 9 }} />;
  }

  return (
    <Animated.Text
      style={[
        styles.wordmarkChar,
        {
          fontFamily: fonts.displayBold,
          color: accent ? colors.brand : colors.ink,
        },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
});

/**
 * Animated under-2.6s in-app splash with Nemo squash drop, floor ripple,
 * staggered golden coins, letter-by-letter "nemo ai" reveal, and tap-to-skip.
 * @param {{ onFinish: () => void }} props
 */
export function AnimatedSplash({ onFinish }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, fonts } = useTheme();
  const reducedMotion = useReducedMotion();
  const finishedRef = useRef(false);

  const dropY = useSharedValue(reducedMotion ? 0 : -200);
  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);
  const rippleProgress = useSharedValue(0);
  const taglineOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const taglineY = useSharedValue(reducedMotion ? 0 : 8);

  const completeOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish?.();
  };

  useEffect(() => {
    const totalMs = reducedMotion ? 1200 : 2400;
    const autoTimer = setTimeout(completeOnce, totalMs);

    if (!reducedMotion) {
      dropY.value = withTiming(0, {
        duration: 400,
        easing: Easing.in(Easing.quad),
      });

      scaleX.value = withDelay(
        380,
        withSequence(
          withTiming(1.2, { duration: 90 }),
          withSpring(1, { damping: 11, stiffness: 210 })
        )
      );

      scaleY.value = withDelay(
        380,
        withSequence(
          withTiming(0.8, { duration: 90 }),
          withSpring(1, { damping: 11, stiffness: 210 })
        )
      );

      rippleProgress.value = withDelay(
        390,
        withTiming(1, { duration: 640, easing: Easing.out(Easing.cubic) })
      );

      const impactTimer = setTimeout(() => triggerHaptic('tap'), 395);

      taglineOpacity.value = withDelay(1120, withTiming(1, { duration: 300 }));
      taglineY.value = withDelay(1120, withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) }));

      return () => {
        clearTimeout(autoTimer);
        clearTimeout(impactTimer);
      };
    }

    return () => clearTimeout(autoTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dropStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: dropY.value },
      { scaleX: scaleX.value },
      { scaleY: scaleY.value },
    ],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: rippleProgress.value > 0 ? Math.max(0, (1 - rippleProgress.value) * 0.5) : 0,
    transform: [
      { scaleX: 0.45 + rippleProgress.value * 1.8 },
      { scaleY: 0.5 + rippleProgress.value * 1.05 },
    ],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: taglineY.value }],
  }));

  const handleSkip = () => {
    triggerHaptic('select');
    completeOnce();
  };

  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      exiting={FadeOut.duration(220)}
      style={[styles.overlay, { backgroundColor: colors.background }]}
    >
      <SkiaAmbientBlobs variant="splash" paused />

      <Pressable
        style={[styles.pressFill, { width, height }]}
        onPress={handleSkip}
        accessibilityRole="button"
        accessibilityLabel="Nemo AI splash screen. Tap anywhere to skip"
      >
        <View style={[styles.safeWrap, { width, height }]}>
          <View style={styles.centerStage}>
            <View style={styles.mascotBox}>
              {COINS.map((coin, index) => (
                <GoldCoin key={index} {...coin} reducedMotion={reducedMotion} />
              ))}

              <Animated.View
                pointerEvents="none"
                style={[styles.floorRipple, { borderColor: colors.brand }, rippleStyle]}
              />

              <Animated.View renderToHardwareTextureAndroid style={dropStyle}>
                <Nemo expression="happy" size={140} interactive={false} />
              </Animated.View>
            </View>

            <View style={styles.wordmarkRow} accessibilityLabel="Nemo AI">
              {WORDMARK_LETTERS.map((item, idx) => (
                <LetterReveal
                  key={idx}
                  char={item.char}
                  accent={item.accent}
                  index={idx}
                  reducedMotion={reducedMotion}
                />
              ))}
            </View>

            <Animated.View style={taglineStyle}>
              <Text
                variant="body"
                align="center"
                color={colors.inkMuted}
                style={[styles.tagline, { fontFamily: fonts.bodyMedium }]}
              >
                Your money, finally making sense.
              </Text>
            </Animated.View>
          </View>

          <Animated.View
            entering={FadeIn.delay(650).duration(260)}
            style={[styles.skipHint, { bottom: Math.max(insets.bottom, 18) + 14 }]}
          >
            <Text variant="caption" muted>
              Tap anywhere to continue
            </Text>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  pressFill: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerStage: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  mascotBox: {
    width: 220,
    height: 184,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  floorRipple: {
    position: 'absolute',
    bottom: 18,
    width: 96,
    height: 24,
    borderRadius: 999,
    borderWidth: 2,
  },
  coin: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  coinInnerRim: {
    width: '78%',
    height: '78%',
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  wordmarkChar: {
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 15,
    lineHeight: 22,
  },
  skipHint: {
    position: 'absolute',
    bottom: 28,
    alignSelf: 'center',
  },
});
