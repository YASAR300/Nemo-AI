import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Circular / squircle icon button with spring press feedback and haptics.
 * @param {Object} props
 * @param {import('react').ReactNode} props.icon
 * @param {'surface' | 'muted' | 'brand' | 'ghost'} [props.variant='surface']
 * @param {number} [props.size=42]
 * @param {boolean} [props.disabled=false]
 * @param {() => void} [props.onPress]
 */
export function IconButton({
  icon,
  variant = 'surface',
  size = 42,
  disabled = false,
  onPress,
  style,
  ...rest
}) {
  const { colors, motion, shadows } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bgMap = {
    surface: colors.surface,
    muted: colors.surfaceMuted,
    brand: colors.brandSoft,
    ghost: 'transparent',
  };

  return (
    <AnimatedPressable
      onPressIn={() => {
        if (!disabled) scale.value = withSpring(0.9, motion.springs.snappy);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, motion.springs.snappy);
      }}
      onPress={() => {
        if (disabled) return;
        triggerHaptic('tap');
        onPress?.();
      }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bgMap[variant],
          borderWidth: variant === 'surface' ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.5 : 1,
        },
        variant === 'surface' ? shadows.sm : null,
        animatedStyle,
        style,
      ]}
      {...rest}
    >
      {icon}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
