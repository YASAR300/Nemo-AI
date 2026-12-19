import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Multi-variant container card: solid (elevated), glass (BlurView), or gradient.
 * @param {Object} props
 * @param {'solid' | 'glass' | 'gradient'} [props.variant='solid']
 * @param {'none' | 'sm' | 'md' | 'lg'} [props.elevation='sm']
 * @param {number} [props.padding]
 * @param {string[]} [props.gradientColors]
 * @param {() => void} [props.onPress]
 */
export function Card({
  children,
  variant = 'solid',
  elevation = 'sm',
  padding,
  gradientColors,
  onPress,
  style,
  ...rest
}) {
  const { colors, isDark, motion, radius, shadows, spacing } = useTheme();
  const scale = useSharedValue(1);
  const resolvedPadding = typeof padding === 'number' ? padding : spacing.base;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const cardShadow = shadows[elevation] || shadows.sm;
  const baseRadius = radius.lg;

  const innerContent = (
    <View style={[styles.clipInner, { borderRadius: Math.max(0, baseRadius - 1) }]}>
      {variant === 'glass' ? (
        <BlurView
          intensity={isDark ? 36 : 55}
          tint={isDark ? 'dark' : 'light'}
          style={[
            styles.inner,
            {
              padding: resolvedPadding,
              backgroundColor: colors.glass,
            },
          ]}
        >
          {children}
        </BlurView>
      ) : variant === 'gradient' ? (
        <LinearGradient
          colors={gradientColors || colors.gradientHero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.inner, { padding: resolvedPadding }]}
        >
          {children}
        </LinearGradient>
      ) : (
        <View style={[styles.inner, { padding: resolvedPadding }]}>{children}</View>
      )}
    </View>
  );

  const shellStyle = [
    styles.shell,
    {
      borderRadius: baseRadius,
      backgroundColor: variant === 'solid' ? colors.surface : colors.surface,
      borderColor: variant === 'glass' ? colors.glassBorder : colors.border,
      borderWidth: 1,
    },
    cardShadow,
    style,
  ];

  if (onPress) {
    return (
      <AnimatedPressable
        onPressIn={() => {
          scale.value = withSpring(0.98, motion.springs.snappy);
        }}
        onPressOut={() => {
          scale.value = withSpring(1, motion.springs.snappy);
        }}
        onPress={() => {
          triggerHaptic('tap');
          onPress();
        }}
        style={[shellStyle, animatedStyle]}
        {...rest}
      >
        {innerContent}
      </AnimatedPressable>
    );
  }

  return (
    <View style={shellStyle} {...rest}>
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {},
  clipInner: {
    width: '100%',
    overflow: 'hidden',
  },
  inner: {
    width: '100%',
  },
});
