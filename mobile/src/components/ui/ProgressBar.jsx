import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';

/**
 * Animated linear progress bar with semantic threshold coloring.
 * @param {Object} props
 * @param {number} props.progress Ratio from 0 to 1 (or >1 for over-budget).
 * @param {number} [props.height=10]
 * @param {string} [props.color]
 * @param {boolean} [props.autoStatus=false]
 */
export function ProgressBar({ progress = 0, height = 10, color, autoStatus = false, style }) {
  const { colors, motion, radius } = useTheme();
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  const widthPct = useSharedValue(clamped);

  useEffect(() => {
    widthPct.value = withSpring(clamped, motion.springs.gentle);
  }, [clamped, widthPct, motion.springs.gentle]);

  let fillColor = color || colors.brand;
  if (autoStatus && !color) {
    if (progress > 1) fillColor = colors.danger;
    else if (progress >= 0.8) fillColor = colors.warning;
    else fillColor = colors.success;
  }

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value * 100}%`,
  }));

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceMuted,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            height,
            borderRadius: radius.pill,
            backgroundColor: fillColor,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    minWidth: 0,
  },
});
