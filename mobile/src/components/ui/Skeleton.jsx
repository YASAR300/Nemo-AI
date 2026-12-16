import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

/**
 * Shimmer skeleton placeholder using Reanimated + LinearGradient.
 * @param {Object} props
 * @param {number | string} [props.width='100%']
 * @param {number} [props.height=16]
 * @param {number} [props.borderRadius]
 */
export function Skeleton({ width = '100%', height = 16, borderRadius, style }) {
  const { colors, isDark, radius } = useTheme();
  const translateX = useSharedValue(-180);

  useEffect(() => {
    translateX.value = withRepeat(
      withTiming(260, { duration: 1250, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
  }, [translateX]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const highlight = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.72)';

  return (
    <View
      style={[
        styles.base,
        {
          width,
          height,
          borderRadius: borderRadius ?? radius.sm,
          backgroundColor: colors.surfaceMuted,
        },
        style,
      ]}
    >
      <Animated.View style={[styles.sweep, shimmerStyle]}>
        <LinearGradient
          colors={['transparent', highlight, 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.gradient}
        />
      </Animated.View>
    </View>
  );
}

/**
 * Prebuilt skeleton list item row.
 */
export function SkeletonRow() {
  const { spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.md }]}>
      <Skeleton width={44} height={44} borderRadius={14} />
      <View style={styles.col}>
        <Skeleton width="58%" height={15} />
        <Skeleton width="36%" height={12} />
      </View>
      <Skeleton width={64} height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    position: 'relative',
  },
  sweep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 140,
  },
  gradient: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  col: {
    flex: 1,
    gap: 8,
  },
});
