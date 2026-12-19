import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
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
export const SparkleBurst = memo(function SparkleBurst({ size, triggerKey }) {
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
});

function ConfettiPiece({ index, total, size, triggerKey }) {
  const { colors } = useTheme();
  const palette = [colors.brand, colors.accent, colors.brandDark, colors.blush, '#5ED190'];
  const color = palette[index % palette.length];
  const angle = ((index * (360 / total) - 90) * Math.PI) / 180;
  const dist = size * (0.52 + (index % 3) * 0.16);
  const isDot = index % 4 === 1;
  const isDiamond = index % 4 === 3;

  const progress = useSharedValue(0);

  useEffect(() => {
    if (!triggerKey) return;
    progress.value = 0;
    progress.value = withDelay(
      (index % 4) * 32,
      withTiming(1, { duration: 880, easing: Easing.out(Easing.quad) })
    );
  }, [triggerKey, index, progress]);

  const style = useAnimatedStyle(() => {
    const x = Math.cos(angle) * dist * progress.value;
    const y = Math.sin(angle) * dist * progress.value + 20 * progress.value * progress.value;
    const rotateDeg = progress.value * (index % 2 === 0 ? 240 : -240) + (isDiamond ? 45 : 0);
    const scale = 0.65 + Math.sin(progress.value * Math.PI) * 0.5;
    const opacity = progress.value < 0.68 ? 1 : Math.max(0, (1 - progress.value) / 0.32);
    return {
      opacity: triggerKey ? opacity : 0,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${rotateDeg}deg` }, { scale }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.confetti,
        {
          backgroundColor: color,
          width: isDot ? 7 : isDiamond ? 7 : 10,
          height: isDot ? 7 : isDiamond ? 7 : 5,
          borderRadius: isDot ? 999 : isDiamond ? 2 : 3,
        },
        style,
      ]}
    />
  );
}

/**
 * Celebratory confetti burst around Nemo when mood="celebrate".
 */
export const ConfettiBurst = memo(function ConfettiBurst({ size, triggerKey }) {
  const total = 12;
  return (
    <View pointerEvents="none" style={styles.centerOverlay}>
      {Array.from({ length: total }).map((_, idx) => (
        <ConfettiPiece key={idx} index={idx} total={total} size={size} triggerKey={triggerKey} />
      ))}
    </View>
  );
});

function ShowerPiece({ piece, screenHeight, triggerKey }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      piece.delay,
      withTiming(1, { duration: piece.duration, easing: Easing.out(Easing.quad) })
    );
  }, [triggerKey, piece.delay, piece.duration, progress]);

  const style = useAnimatedStyle(() => {
    const y = -32 + (screenHeight * 0.84 + 50) * progress.value;
    const x = piece.startX + Math.sin(progress.value * Math.PI * piece.swayFreq + piece.phase) * piece.swayAmp;
    const rotate = `${piece.spinDir * progress.value * 360}deg`;
    const fadeIn = progress.value < 0.08 ? progress.value / 0.08 : 1;
    const fadeOut = progress.value > 0.72 ? Math.max(0, (1 - progress.value) / 0.28) : 1;
    return {
      opacity: fadeIn * fadeOut * 0.92,
      transform: [{ translateX: x }, { translateY: y }, { rotate }],
    };
  });

  return (
    <Animated.View
      renderToHardwareTextureAndroid
      style={[
        styles.showerPiece,
        {
          width: piece.width,
          height: piece.height,
          borderRadius: piece.borderRadius,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

/**
 * Lightweight 60fps celebratory confetti shower for the global Nemo celebrating overlay.
 */
export const CelebrationConfettiShower = memo(function CelebrationConfettiShower({ triggerKey }) {
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();

  const pieces = useMemo(() => {
    const count = 18;
    const palette = [
      colors.brand,
      colors.accent,
      colors.brandDark,
      colors.blush,
      '#6FD39B',
      '#F7D060',
    ];
    return Array.from({ length: count }).map((_, idx) => {
      const kind = idx % 3;
      const lane = 14 + ((idx + 0.5) / count) * Math.max(width - 28, 280);
      const jitter = ((idx * 37) % 24) - 12;
      return {
        id: idx,
        startX: lane + jitter,
        width: kind === 0 ? 11 : kind === 1 ? 8 : 7,
        height: kind === 0 ? 5 : kind === 1 ? 8 : 7,
        borderRadius: kind === 1 ? 999 : 2.5,
        color: palette[idx % palette.length],
        delay: (idx % 6) * 70,
        duration: 2100 + (idx % 4) * 300,
        swayAmp: 14 + (idx % 3) * 8,
        swayFreq: 2 + (idx % 3) * 0.7,
        phase: (idx * 0.9) % (Math.PI * 2),
        spinDir: idx % 2 === 0 ? 1 : -1,
      };
    });
  }, [width, colors.brand, colors.accent, colors.brandDark, colors.blush]);

  return (
    <View pointerEvents="none" style={styles.showerLayer}>
      {pieces.map((piece) => (
        <ShowerPiece
          key={`${triggerKey}-${piece.id}`}
          piece={piece}
          screenHeight={height}
          triggerKey={triggerKey}
        />
      ))}
    </View>
  );
});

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
export const ThinkingDots = memo(function ThinkingDots({ size }) {
  const { colors } = useTheme();
  const r = Math.max(20, size * 0.26);

  return (
    <View pointerEvents="none" style={[styles.thinkingWrap, { top: -6 }]}>
      <OrbitDot delay={0} color={colors.brand} size={7} radiusPx={r} />
      <OrbitDot delay={730} color={colors.accent} size={6} radiusPx={r} />
      <OrbitDot delay={1460} color={colors.brandDark} size={5} radiusPx={r} />
    </View>
  );
});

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
  },
  showerLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 3,
    overflow: 'hidden',
  },
  showerPiece: {
    position: 'absolute',
    top: 0,
    left: 0,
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
