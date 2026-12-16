import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Animated circular progress ring powered by Reanimated and react-native-svg.
 * @param {Object} props
 * @param {number} props.progress Ratio from 0 to 1.
 * @param {number} [props.size=96]
 * @param {number} [props.strokeWidth=10]
 * @param {string} [props.color]
 * @param {import('react').ReactNode} [props.children]
 */
export function ProgressRing({
  progress = 0,
  size = 96,
  strokeWidth = 10,
  color,
  trackColor,
  children,
  style,
}) {
  const { colors, motion } = useTheme();
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  const animProgress = useSharedValue(clamped);

  useEffect(() => {
    animProgress.value = withSpring(clamped, motion.springs.gentle);
  }, [clamped, animProgress, motion.springs.gentle]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animProgress.value),
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }, style]}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={trackColor || colors.surfaceMuted}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color || colors.brand}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children ? <View style={styles.center}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  svg: {
    position: 'absolute',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
