import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { NEMO_ASSETS, NemoFallbackVector } from './nemoAssets';
import { ConfettiBurst, SparkleBurst, ThinkingDots } from './NemoParticles';

const CHEERFUL_EXPRESSIONS = ['happy', 'wink', 'celebrating', 'wave'];
const SKIP_BLINK_EXPRESSIONS = new Set(['blink', 'sleeping', 'celebrating', 'wink']);

/**
 * Animated Nemo companion mascot with breathing, floating, random blinking,
 * tap sparkles, mood behaviors, speaking pulses, and reduced-motion support.
 * @param {Object} props
 * @param {'wave'|'saving'|'happy'|'blink'|'thinking'|'listening'|'celebrating'|'worried'|'sleeping'|'surprised'|'scanning'|'wink'} [props.expression='wave']
 * @param {number} [props.size=112]
 * @param {'idle' | 'thinking' | 'celebrate' | 'worried'} [props.mood='idle']
 * @param {boolean} [props.speaking=false]
 * @param {boolean} [props.interactive=true]
 * @param {boolean} [props.paused=false]
 * @param {boolean} [props.usePlaceholder=false]
 * @param {() => void} [props.onPress]
 */
export const Nemo = memo(function Nemo({
  expression = 'wave',
  size = 112,
  mood = 'idle',
  speaking = false,
  interactive = true,
  paused = false,
  showShadow = true,
  usePlaceholder = false,
  onPress,
  onEasterEgg,
  style,
}) {
  const { colors, motion } = useTheme();
  const osReducedMotion = useReducedMotion();
  const userReduceMotion = usePreferencesStore((s) => s.reduceMotion);
  const reducedMotion = Boolean(osReducedMotion || userReduceMotion);

  const [overrideExpr, setOverrideExpr] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);

  const tapTimerRef = useRef(null);
  const blinkTimerRef = useRef(null);
  const blinkRestoreRef = useRef(null);
  const mountedExprRef = useRef(expression);
  const rapidTapCountRef = useRef(0);
  const rapidTapResetRef = useRef(null);

  const activeExpression = overrideExpr || expression;

  const breathY = useSharedValue(1);
  const floatY = useSharedValue(0);
  const reactScaleX = useSharedValue(1);
  const reactScaleY = useSharedValue(1);
  const speakScale = useSharedValue(1);
  const tiltDeg = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const jumpY = useSharedValue(0);
  const spinDeg = useSharedValue(0);

  // Squash & stretch when expression prop changes (skip on initial mount for instant boot)
  useEffect(() => {
    setImageError(false);
    if (mountedExprRef.current === expression) return;
    mountedExprRef.current = expression;
    if (reducedMotion || paused) return;

    reactScaleX.value = withSequence(
      withTiming(1.06, { duration: 80 }),
      withSpring(1, motion.springs.bouncy)
    );
    reactScaleY.value = withSequence(
      withTiming(0.94, { duration: 80 }),
      withSpring(1, motion.springs.bouncy)
    );
  }, [expression, reducedMotion, paused, reactScaleX, reactScaleY, motion.springs.bouncy]);

  // Idle breathing & floating
  useEffect(() => {
    if (reducedMotion || paused) {
      breathY.value = 1;
      floatY.value = 0;
      return;
    }
    breathY.value = withRepeat(
      withSequence(
        withTiming(1.024, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    floatY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1650, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1650, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, paused, breathY, floatY]);

  // Speaking rhythmic pulse
  useEffect(() => {
    if (!speaking || reducedMotion || paused) {
      speakScale.value = withTiming(1, { duration: 120 });
      return;
    }
    speakScale.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 180, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.985, { duration: 180, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [speaking, reducedMotion, paused, speakScale]);

  // Mood animations: thinking tilt, worried shake, celebrate jump + confetti
  useEffect(() => {
    if (reducedMotion || paused) {
      tiltDeg.value = 0;
      shakeX.value = 0;
      jumpY.value = 0;
      return;
    }

    if (mood === 'thinking') {
      tiltDeg.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
          withTiming(4, { duration: 1200, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      );
    } else {
      tiltDeg.value = withTiming(0, { duration: 180 });
    }

    if (mood === 'worried') {
      shakeX.value = withRepeat(
        withSequence(
          withTiming(-3.5, { duration: 110 }),
          withTiming(3.5, { duration: 110 }),
          withTiming(-2, { duration: 110 }),
          withTiming(0, { duration: 110 }),
          withTiming(0, { duration: 900 })
        ),
        -1,
        false
      );
    } else {
      shakeX.value = withTiming(0, { duration: 140 });
    }

    if (mood === 'celebrate') {
      triggerHaptic('success');
      setConfettiKey((k) => k + 1);
      jumpY.value = withSequence(
        withSpring(-16, motion.springs.bouncy),
        withSpring(0, motion.springs.gentle)
      );
    }
  }, [mood, reducedMotion, paused, tiltDeg, shakeX, jumpY, motion.springs.bouncy, motion.springs.gentle]);

  // Random blink every 3.5-6.5 seconds for ~115ms (disabled when paused)
  useEffect(() => {
    if (paused || SKIP_BLINK_EXPRESSIONS.has(expression)) return;
    let active = true;

    const scheduleBlink = () => {
      const delay = 3500 + Math.random() * 3000;
      blinkTimerRef.current = setTimeout(() => {
        if (!active) return;
        if (!SKIP_BLINK_EXPRESSIONS.has(expression) && !overrideExpr) {
          setOverrideExpr('blink');
          blinkRestoreRef.current = setTimeout(() => {
            if (active) setOverrideExpr((cur) => (cur === 'blink' ? null : cur));
          }, 115);
        }
        scheduleBlink();
      }, delay);
    };

    scheduleBlink();
    return () => {
      active = false;
      clearTimeout(blinkTimerRef.current);
      clearTimeout(blinkRestoreRef.current);
    };
  }, [expression, overrideExpr, paused]);

  useEffect(() => {
    return () => {
      clearTimeout(tapTimerRef.current);
      clearTimeout(rapidTapResetRef.current);
    };
  }, []);

  const handleTap = () => {
    if (!interactive) return;

    // 5 rapid taps within 2.4s triggers the celebratory spin + coin-confetti easter egg
    rapidTapCountRef.current += 1;
    clearTimeout(rapidTapResetRef.current);
    if (rapidTapCountRef.current >= 5) {
      rapidTapCountRef.current = 0;
      triggerHaptic('success');
      if (!reducedMotion) {
        spinDeg.value = 0;
        spinDeg.value = withTiming(360, { duration: 640, easing: Easing.out(Easing.cubic) }, () => {
          spinDeg.value = 0;
        });
        jumpY.value = withSequence(
          withSpring(-18, motion.springs.bouncy),
          withSpring(0, motion.springs.gentle)
        );
        setConfettiKey((k) => k + 1);
      }
      setOverrideExpr('celebrating');
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = setTimeout(() => setOverrideExpr(null), 1600);
      onEasterEgg?.();
      onPress?.();
      return;
    }

    rapidTapResetRef.current = setTimeout(() => {
      rapidTapCountRef.current = 0;
    }, 2400);

    triggerHaptic('tap');

    if (!reducedMotion) {
      reactScaleX.value = withSequence(
        withTiming(1.13, { duration: 85 }),
        withSpring(1, motion.springs.bouncy)
      );
      reactScaleY.value = withSequence(
        withTiming(0.86, { duration: 85 }),
        withSpring(1, motion.springs.bouncy)
      );
      setSparkleKey((k) => k + 1);
    }

    const candidates = CHEERFUL_EXPRESSIONS.filter((e) => e !== expression);
    const nextExpr = candidates[Math.floor(Math.random() * candidates.length)] || 'happy';
    setOverrideExpr(nextExpr);

    clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      setOverrideExpr(null);
    }, 1150);

    onPress?.();
  };

  const mascotStyle = useAnimatedStyle(() => {
    const breathAnchorShift = -((breathY.value - 1) * size * 0.5);
    return {
      transform: [
        { translateX: shakeX.value },
        { translateY: floatY.value + jumpY.value + breathAnchorShift },
        { rotate: `${tiltDeg.value + spinDeg.value}deg` },
        { scaleX: reactScaleX.value * speakScale.value },
        { scaleY: breathY.value * reactScaleY.value * speakScale.value },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const lift = Math.abs(floatY.value + jumpY.value);
    const factor = Math.max(0.75, 1 - lift * 0.018);
    return {
      transform: [{ scaleX: factor }, { scaleY: factor }],
      opacity: Math.max(0.1, 0.22 - lift * 0.008),
    };
  });

  const source = NEMO_ASSETS[activeExpression] || NEMO_ASSETS.wave;
  const frameWidth = Math.round(size * 1.32);
  const shadowWidth = Math.round(size * 0.64);

  return (
    <View style={[styles.root, { width: frameWidth, height: size + 16 }, style]}>
      {mood === 'thinking' && !reducedMotion && !paused ? <ThinkingDots size={size} /> : null}
      {sparkleKey > 0 && !reducedMotion ? <SparkleBurst size={size} triggerKey={sparkleKey} /> : null}
      {confettiKey > 0 && !reducedMotion ? <ConfettiBurst size={size} triggerKey={confettiKey} /> : null}

      <Pressable
        onPress={handleTap}
        disabled={!interactive}
        accessibilityRole={interactive ? 'button' : 'image'}
        accessibilityLabel={`Nemo companion looking ${activeExpression}`}
        style={styles.touchArea}
      >
        <Animated.View
          renderToHardwareTextureAndroid
          style={[{ width: frameWidth, height: size }, styles.mascotBox, mascotStyle]}
        >
          {usePlaceholder || imageError || !source ? (
            <NemoFallbackVector size={size} expression={activeExpression} />
          ) : (
            <Image
              source={source}
              style={styles.image}
              contentFit="contain"
              autoplay={!paused}
              cachePolicy="memory-disk"
              transition={0}
              onError={() => setImageError(true)}
            />
          )}
        </Animated.View>
      </Pressable>

      {/* Lightweight ground shadow scaling opposite to float */}
      {showShadow ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.groundShadow,
            { width: shadowWidth, backgroundColor: colors.shadow },
            shadowStyle,
          ]}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  touchArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  groundShadow: {
    height: 10,
    borderRadius: 999,
    marginTop: 2,
  },
});
