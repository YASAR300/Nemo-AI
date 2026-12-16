import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

function SparkleParticle({ angleDeg, distance, color, triggerKey }) {
  const progress = useSharedValue(0);
  const rad = (angleDeg * Math.PI) / 180;

  useEffect(() => {
    if (!triggerKey) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration: 540, easing: Easing.out(Easing.cubic) });
  }, [triggerKey, progress]);

  const style = useAnimatedStyle(() => {
    const x = Math.cos(rad) * distance * progress.value;
    const y = Math.sin(rad) * distance * progress.value;
    const opacity = progress.value < 0.7 ? 1 : Math.max(0, (1 - progress.value) / 0.3);
    const scale = 0.5 + Math.sin(progress.value * Math.PI) * 0.85;
    return {
      opacity: triggerKey ? opacity : 0,
      transform: [{ translateX: x }, { translateY: y }, { scale }],
    };
  });

  return <Animated.View style={[styles.sparkle, { backgroundColor: color }, style]} />;
}

/**
 * Burst of 6 radial sparkle particles played on tap reactions.
 */
export function SparkleBurst({ size, triggerKey }) {
  const { colors } = useTheme();
  const palette = [colors.accent, colors.brand, colors.blush, colors.accent, colors.brand, colors.blush];
  const dist = size * 0.56;

  return (
    <View pointerEvents="none" style={styles.centerOverlay}>
      {palette.map((color, idx) => (
        <SparkleParticle
          key={idx}
          angleDeg={idx * 60 - 30}
          distance={dist}
          color={color}
          triggerKey={triggerKey}
        />
      ))}
    </View>
  );
}

function ConfettiPiece({ index, size, triggerKey }) {
  const { colors } = useTheme();
  const palette = [colors.accent, colors.brand, colors.blush, colors.success, colors.info];
  const color = palette[index % palette.length];
  const angle = ((index * 36 - 90) * Math.PI) / 180;
  const dist = size * (0.48 + (index % 3) * 0.14);

  const progress = useSharedValue(0);

  useEffect(() => {
    if (!triggerKey) return;
    progress.value = 0;
    progress.value = withDelay(
      (index % 4) * 35,
      withTiming(1, { duration: 820, easing: Easing.out(Easing.quad) })
    );
  }, [triggerKey, index, progress]);

  const style = useAnimatedStyle(() => {
    const x = Math.cos(angle) * dist * progress.value;
    const y = Math.sin(angle) * dist * progress.value + 16 * progress.value * progress.value;
    const rotate = `${progress.value * (index % 2 === 0 ? 220 : -220)}deg`;
    const opacity = progress.value < 0.65 ? 1 : Math.max(0, (1 - progress.value) / 0.35);
    return {
      opacity: triggerKey ? opacity : 0,
      transform: [{ translateX: x }, { translateY: y }, { rotate }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.confetti,
        {
          backgroundColor: color,
          width: index % 2 === 0 ? 8 : 6,
          height: index % 2 === 0 ? 5 : 9,
        },
        style,
      ]}
    />
  );
}

/**
 * Celebratory confetti burst around Nemo when mood="celebrate".
 */
export function ConfettiBurst({ size, triggerKey }) {
  return (
    <View pointerEvents="none" style={styles.centerOverlay}>
      {Array.from({ length: 10 }).map((_, idx) => (
        <ConfettiPiece key={idx} index={idx} size={size} triggerKey={triggerKey} />
      ))}
    </View>
  );
}

function OrbitDot({ delay, color, size, radiusPx }) {
  const angle = useSharedValue(0);

  useEffect(() => {
    angle.value = withDelay(
      delay,
      withRepeat(withTiming(Math.PI * 2, { duration: 2200, easing: Easing.linear }), -1, false)
    );
  }, [delay, angle]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.cos(angle.value) * radiusPx },
      { translateY: Math.sin(angle.value) * (radiusPx * 0.28) },
      { scale: 0.8 + (Math.sin(angle.value) + 1) * 0.2 },
    ],
    opacity: 0.55 + (Math.sin(angle.value) + 1) * 0.22,
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: 999,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

/**
 * Three small orbiting dots above Nemo when mood="thinking".
 */
export function ThinkingDots({ size }) {
  const { colors } = useTheme();
  const r = Math.max(20, size * 0.26);

  return (
    <View pointerEvents="none" style={[styles.thinkingWrap, { top: -6 }]}>
      <OrbitDot delay={0} color={colors.brand} size={7} radiusPx={r} />
      <OrbitDot delay={730} color={colors.accent} size={6} radiusPx={r} />
      <OrbitDot delay={1460} color={colors.brandDark} size={5} radiusPx={r} />
    </View>
  );
}

const styles = StyleSheet.create({
  centerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  sparkle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  confetti: {
    position: 'absolute',
    borderRadius: 2,
  },
  thinkingWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
});
