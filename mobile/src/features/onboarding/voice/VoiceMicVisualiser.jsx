import { Mic, Square } from 'lucide-react-native';
import { useEffect } from 'react';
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
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const BAR_WEIGHTS = [0.42, 0.7, 0.95, 0.65, 1.0, 0.65, 0.95, 0.7, 0.42];

function WaveformBar({ weight, volumeLevel, active, color, idx }) {
  const animStyle = useAnimatedStyle(() => {
    const level = active ? Math.max(0.18, volumeLevel.value) : 0.14;
    const wave = active ? Math.sin(volumeLevel.value * 9 + idx * 0.9) * 4 : 0;
    const height = Math.max(6, Math.min(34, 8 + level * weight * 26 + wave));
    return {
      height,
      opacity: active ? 0.55 + level * 0.45 : 0.28,
    };
  });

  return (
    <Animated.View style={[styles.bar, { backgroundColor: color }, animStyle]} />
  );
}

/**
 * Concentric pulsing rings, live volume waveform bars, and big interactive Mic CTA.
 */
export function VoiceMicVisualiser({
  listening,
  disabled,
  volumeLevel,
  statusLabel,
  onPress,
}) {
  const { colors, fonts, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const idlePulse = useSharedValue(1);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    if (!listening || reducedMotion) {
      idlePulse.value = 1;
      return;
    }
    idlePulse.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [listening, reducedMotion, idlePulse]);

  const outerRingStyle = useAnimatedStyle(() => {
    const vBoost = listening ? volumeLevel.value * 0.34 : 0;
    const scale = idlePulse.value + vBoost;
    return {
      transform: [{ scale }],
      opacity: listening ? 0.22 + volumeLevel.value * 0.25 : 0,
    };
  });

  const innerRingStyle = useAnimatedStyle(() => {
    const vBoost = listening ? volumeLevel.value * 0.2 : 0;
    const scale = 1 + vBoost;
    return {
      transform: [{ scale }],
      opacity: listening ? 0.34 + volumeLevel.value * 0.3 : 0,
    };
  });

  const buttonScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <View style={styles.wrap}>
      {/* Live Microphone Waveform */}
      <View style={styles.waveRow}>
        {BAR_WEIGHTS.map((weight, idx) => (
          <WaveformBar
            key={idx}
            idx={idx}
            weight={weight}
            volumeLevel={volumeLevel}
            active={listening}
            color={listening ? colors.brand : colors.border}
          />
        ))}
      </View>

      {/* Big Mic Button with Concentric Volume Rings */}
      <View style={styles.micStage}>
        <Animated.View
          pointerEvents="none"
          style={[styles.ringOuter, { backgroundColor: colors.brand }, outerRingStyle]}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.ringInner, { backgroundColor: colors.brand }, innerRingStyle]}
        />

        <Animated.View style={buttonScaleStyle}>
          <Pressable
            disabled={disabled}
            onPress={() => {
              triggerHaptic(listening ? 'select' : 'tap');
              onPress?.();
            }}
            onPressIn={() => {
              pressScale.value = withSpring(0.93, { damping: 14, stiffness: 260 });
            }}
            onPressOut={() => {
              pressScale.value = withSpring(1, { damping: 14, stiffness: 260 });
            }}
            accessibilityRole="button"
            accessibilityLabel={listening ? 'Stop listening' : 'Tap to speak to Nemo'}
            style={[
              styles.micBtn,
              shadows.lg,
              {
                backgroundColor: listening ? colors.brand : colors.ink,
                opacity: disabled ? 0.55 : 1,
              },
            ]}
          >
            {listening ? (
              <Square size={24} color="#FFFFFF" fill="#FFFFFF" />
            ) : (
              <Mic size={28} color="#FFFFFF" strokeWidth={2.2} />
            )}
          </Pressable>
        </Animated.View>
      </View>

      <Text
        variant="caption"
        style={{
          fontFamily: fonts.bodySemiBold,
          color: listening ? colors.brandDark : colors.inkMuted,
        }}
      >
        {statusLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 10,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
  },
  bar: {
    width: 4,
    borderRadius: 999,
  },
  micStage: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOuter: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 999,
  },
  ringInner: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 999,
  },
  micBtn: {
    width: 74,
    height: 74,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
