import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function LoadingDot({ delay, color }) {
  const opacity = useSharedValue(0.35);
  const translateY = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0.35, { duration: 320 })), -1, false)
    );
    translateY.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(-3, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false)
    );
  }, [delay, opacity, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

/**
 * Animated fintech button with gradient primary, secondary, ghost, and danger variants.
 * @param {Object} props
 * @param {string} [props.title]
 * @param {'primary' | 'secondary' | 'ghost' | 'danger'} [props.variant='primary']
 * @param {'sm' | 'md' | 'lg'} [props.size='md']
 * @param {boolean} [props.loading=false]
 * @param {boolean} [props.disabled=false]
 * @param {boolean} [props.fullWidth=false]
 * @param {import('react').ReactNode} [props.leftIcon]
 * @param {import('react').ReactNode} [props.rightIcon]
 * @param {() => void} [props.onPress]
 */
export function Button({
  title,
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  onPress,
  style,
  textStyle,
  ...rest
}) {
  const { colors, fonts, motion, radius, shadows, spacing } = useTheme();
  const osReducedMotion = useReducedMotion();
  const userReduceMotion = usePreferencesStore((s) => s.reduceMotion);
  const reducedMotion = Boolean(osReducedMotion || userReduceMotion);
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const heightMap = { sm: 44, md: 50, lg: 56 };
  const fontSizeMap = { sm: 13, md: 15, lg: 16 };
  const paddingMap = { sm: spacing.base, md: spacing.xl, lg: spacing.xl };

  const textColor =
    variant === 'primary'
      ? colors.onBrand || colors.ink
      : variant === 'danger'
        ? colors.white
        : variant === 'secondary'
          ? colors.ink
          : colors.brand;

  const handlePressIn = () => {
    if (isDisabled || reducedMotion) return;
    scale.value = withSpring(0.965, motion.springs.snappy);
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    scale.value = withSpring(1, motion.springs.snappy);
  };

  const handlePress = () => {
    if (isDisabled) return;
    triggerHaptic(variant === 'danger' ? 'warning' : 'tap');
    onPress?.();
  };

  const content = (
    <View style={styles.innerRow}>
      {loading ? (
        <View style={styles.dotsRow}>
          <LoadingDot delay={0} color={textColor} />
          <LoadingDot delay={120} color={textColor} />
          <LoadingDot delay={240} color={textColor} />
        </View>
      ) : (
        <>
          {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
          <Text
            style={[
              {
                fontFamily: fonts.bodyBold,
                fontSize: fontSizeMap[size],
                color: textColor,
              },
              textStyle,
            ]}
          >
            {title || children}
          </Text>
          {rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
        </>
      )}
    </View>
  );

  const containerStyle = [
    styles.base,
    {
      height: heightMap[size],
      borderRadius: radius.pill,
      opacity: isDisabled ? 0.56 : 1,
      alignSelf: fullWidth ? 'stretch' : 'flex-start',
    },
    variant === 'primary' ? shadows.sm : null,
    variant === 'secondary'
      ? {
          backgroundColor: colors.surface,
          borderWidth: 1.2,
          borderColor: colors.border,
          paddingHorizontal: paddingMap[size],
        }
      : null,
    variant === 'ghost'
      ? {
          backgroundColor: 'transparent',
          paddingHorizontal: paddingMap[size],
        }
      : null,
    variant === 'danger'
      ? {
          backgroundColor: colors.danger,
          paddingHorizontal: paddingMap[size],
        }
      : null,
    animatedStyle,
    style,
  ];

  return (
    <AnimatedPressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={containerStyle}
      {...rest}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={colors.gradientBrand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gradientFill, { paddingHorizontal: paddingMap[size], borderRadius: radius.pill }]}
        >
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradientFill: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
});
