import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Custom animated toggle switch with spring thumb and haptic feedback.
 * @param {Object} props
 * @param {boolean} props.value
 * @param {(next: boolean) => void} props.onValueChange
 * @param {boolean} [props.disabled=false]
 */
export function Switch({ value = false, onValueChange, disabled = false, style }) {
  const { colors, motion, radius, shadows } = useTheme();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: motion.durations.fast });
  }, [value, progress, motion.durations.fast]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.border, colors.brand]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withSpring(value ? 22 : 0, motion.springs.snappy),
      },
    ],
  }));

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        triggerHaptic('select');
        onValueChange?.(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      hitSlop={8}
      style={[{ opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Animated.View style={[styles.track, { borderRadius: radius.pill }, trackStyle]}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: colors.white, borderRadius: radius.pill },
            shadows.sm,
            thumbStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 52,
    height: 30,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 24,
    height: 24,
  },
});
