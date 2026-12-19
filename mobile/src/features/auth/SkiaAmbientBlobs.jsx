import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { memo, useEffect } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/**
 * Lightweight 60fps Skia radial gradient blobs for splash & intro screens.
 * Uses smooth multi-stop radial gradients instead of expensive full-screen BlurMask passes.
 */
export const SkiaAmbientBlobs = memo(function SkiaAmbientBlobs({ variant = 'intro', paused = false }) {
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || paused || Platform.OS === 'web') return;
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 7500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 7500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, paused, drift]);

  const blob1Center = useDerivedValue(() =>
    vec(width * (0.16 + drift.value * 0.1), height * (0.16 + drift.value * 0.05))
  );
  const blob2Center = useDerivedValue(() =>
    vec(width * (0.86 - drift.value * 0.09), height * (0.44 - drift.value * 0.05))
  );
  const blob3Center = useDerivedValue(() =>
    vec(width * (0.46 + drift.value * 0.1), height * (0.86 - drift.value * 0.04))
  );

  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.webBlob, styles.webBlobMint]} />
        <View style={[styles.webBlob, styles.webBlobGold]} />
      </View>
    );
  }

  const r1 = width * 0.65;
  const r2 = width * 0.54;
  const r3 = width * 0.62;

  const mintStops =
    variant === 'splash'
      ? ['rgba(63, 166, 107, 0.20)', 'rgba(63, 166, 107, 0.08)', 'rgba(232, 247, 239, 0)']
      : ['rgba(63, 166, 107, 0.17)', 'rgba(63, 166, 107, 0.07)', 'rgba(232, 247, 239, 0)'];

  const goldStops = [
    'rgba(245, 196, 67, 0.16)',
    'rgba(245, 196, 67, 0.06)',
    'rgba(253, 244, 215, 0)',
  ];

  const softMintStops = [
    'rgba(232, 247, 239, 0.85)',
    'rgba(232, 247, 239, 0.35)',
    'rgba(250, 251, 247, 0)',
  ];

  return (
    <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Circle c={blob1Center} r={r1}>
        <RadialGradient c={blob1Center} r={r1} positions={[0, 0.55, 1]} colors={mintStops} />
      </Circle>

      <Circle c={blob2Center} r={r2}>
        <RadialGradient c={blob2Center} r={r2} positions={[0, 0.52, 1]} colors={goldStops} />
      </Circle>

      <Circle c={blob3Center} r={r3}>
        <RadialGradient c={blob3Center} r={r3} positions={[0, 0.55, 1]} colors={softMintStops} />
      </Circle>
    </Canvas>
  );
});

const styles = StyleSheet.create({
  webBlob: {
    position: 'absolute',
    borderRadius: 999,
  },
  webBlobMint: {
    width: 280,
    height: 280,
    top: -40,
    left: -60,
    backgroundColor: 'rgba(63, 166, 107, 0.14)',
  },
  webBlobGold: {
    width: 240,
    height: 240,
    bottom: 60,
    right: -50,
    backgroundColor: 'rgba(245, 196, 67, 0.12)',
  },
});
