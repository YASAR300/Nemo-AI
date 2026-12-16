import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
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
import Svg, { Ellipse } from 'react-native-svg';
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
 * @param {boolean} [props.usePlaceholder=false]
 * @param {() => void} [props.onPress]
 */
export function Nemo({
  expression = 'wave',
  size = 112,
  mood = 'idle',
  speaking = false,
  interactive = true,
  usePlaceholder = false,
  onPress,
  style,
}) {
  const { colors, motion } = useTheme();
  const reducedMotion = useReducedMotion();

  const [overrideExpr, setOverrideExpr] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);

  const tapTimerRef = useRef(null);
  const blinkTimerRef = useRef(null);
  const blinkRestoreRef = useRef(null);

  const activeExpression = overrideExpr || expression;

  const breathY = useSharedValue(1);
  const floatY = useSharedValue(0);
  const reactScaleX = useSharedValue(1);
  const reactScaleY = useSharedValue(1);
  const speakScale = useSharedValue(1);
  const tiltDeg = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const jumpY = useSharedValue(0);

  // Squash & stretch when expression prop changes
  useEffect(() => {
    setImageError(false);
    if (reducedMotion) return;
    reactScaleX.value = withSequence(
      withTiming(1.07, { duration: 90 }),
      withSpring(1, motion.springs.bouncy)
    );
    reactScaleY.value = withSequence(
      withTiming(0.93, { duration: 90 }),
      withSpring(1, motion.springs.bouncy)
    );
  }, [expression, reducedMotion, reactScaleX, reactScaleY, motion.springs.bouncy]);

  // Idle breathing & floating
  useEffect(() => {
    if (reducedMotion) {
      breathY.value = 1;
      floatY.value = 0;
      return;
    }
    breathY.value = withRepeat(
      withSequence(
        withTiming(1.025, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    floatY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 1650, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1650, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, breathY, floatY]);

  // Speaking rhythmic pulse
  useEffect(() => {
    if (!speaking || reducedMotion) {
      speakScale.value = withTiming(1, { duration: 120 });
      return;
    }
    speakScale.value = withRepeat(
      withSequence(
        withTiming(1.045, { duration: 180, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.985, { duration: 180, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [speaking, reducedMotion, speakScale]);

  // Mood animations: thinking tilt, worried shake, celebrate jump + confetti
  useEffect(() => {
    if (reducedMotion) {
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
      tiltDeg.value = withTiming(0, { duration: 200 });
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
      shakeX.value = withTiming(0, { duration: 150 });
    }

    if (mood === 'celebrate') {
      triggerHaptic('success');
      setConfettiKey((k) => k + 1);
      jumpY.value = withSequence(
        withSpring(-18, motion.springs.bouncy),
        withSpring(0, motion.springs.gentle)
      );
    }
  }, [mood, reducedMotion, tiltDeg, shakeX, jumpY, motion.springs.bouncy, motion.springs.gentle]);

  // Random blink every 3-6 seconds for ~110ms
  useEffect(() => {
    let active = true;

    const scheduleBlink = () => {
      const delay = 3000 + Math.random() * 3000;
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
  }, [expression, overrideExpr]);

  useEffect(() => {
    return () => {
      clearTimeout(tapTimerRef.current);
    };
  }, []);

  const handleTap = () => {
    if (!interactive) return;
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
    // Bottom-anchored breathing compensation
    const breathAnchorShift = -((breathY.value - 1) * size * 0.5);
    return {
      transform: [
        { translateX: shakeX.value },
        { translateY: floatY.value + jumpY.value + breathAnchorShift },
        { rotate: `${tiltDeg.value}deg` },
        { scaleX: reactScaleX.value * speakScale.value },
        { scaleY: breathY.value * reactScaleY.value * speakScale.value },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const lift = Math.abs(floatY.value + jumpY.value);
    const factor = Math.max(0.72, 1 - lift * 0.018);
    return {
      transform: [{ scaleX: factor }, { scaleY: factor }],
      opacity: Math.max(0.12, 0.28 - lift * 0.008),
    };
  });

  const source = NEMO_ASSETS[activeExpression] || NEMO_ASSETS.wave;
  const frameWidth = Math.round(size * 1.32);

  return (
    <View style={[styles.root, { width: frameWidth, height: size + 16 }, style]}>
      {mood === 'thinking' && !reducedMotion ? <ThinkingDots size={size} /> : null}
      {!reducedMotion ? <SparkleBurst size={size} triggerKey={sparkleKey} /> : null}
      {!reducedMotion ? <ConfettiBurst size={size} triggerKey={confettiKey} /> : null}

      <Pressable
        onPress={handleTap}
        disabled={!interactive}
        accessibilityRole={interactive ? 'button' : 'image'}
        accessibilityLabel={`Nemo companion looking ${activeExpression}`}
        style={styles.touchArea}
      >
        <Animated.View style={[{ width: frameWidth, height: size }, styles.mascotBox, mascotStyle]}>
          {usePlaceholder || imageError || !source ? (
            <NemoFallbackVector size={size} expression={activeExpression} />
          ) : (
            <Image
              source={source}
              style={styles.image}
              contentFit="contain"
              autoplay
              transition={140}
              onError={() => setImageError(true)}
            />
          )}
        </Animated.View>
      </Pressable>

      {/* Soft ground shadow scaling opposite to float */}
      <Animated.View style={[styles.shadowWrap, shadowStyle]}>
        <Svg width={size * 0.72} height={12} viewBox="0 0 100 16">
          <Ellipse cx="50" cy="8" rx="44" ry="6.5" fill={colors.shadow} />
        </Svg>
      </Animated.View>
    </View>
  );
}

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
  shadowWrap: {
    marginTop: 2,
    alignItems: 'center',
  },
});
