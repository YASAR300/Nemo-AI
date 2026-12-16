import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { getTheme, radius } from '@/theme/tokens';

/**
 * Shimmer-like pulsing skeleton placeholder.
 * @param {Object} props
 * @param {number | string} [props.width='100%']
 * @param {number} [props.height=16]
 * @param {number} [props.borderRadius=radius.sm]
 * @param {object} [props.style]
 */
export function Skeleton({ width = '100%', height = 16, borderRadius = radius.sm, style }) {
  const scheme = useColorScheme();
  const theme = getTheme(scheme);
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(0.9, { duration: 750 }), withTiming(0.45, { duration: 750 })),
      -1,
      false
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: theme.border,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}
