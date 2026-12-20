import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

/**
 * Fintech text input with floating animated label, focus ring, error shake, and secure toggle.
 * @param {Object} props
 * @param {string} props.label
 * @param {string} [props.value='']
 * @param {(text: string) => void} [props.onChangeText]
 * @param {string} [props.placeholder]
 * @param {string} [props.error]
 * @param {string} [props.helper]
 * @param {boolean} [props.secureTextEntry=false]
 * @param {import('react').ReactNode} [props.leftIcon]
 * @param {import('react').ReactNode} [props.rightIcon]
 */
export function Input({
  label,
  value = '',
  onChangeText,
  placeholder,
  error,
  helper,
  secureTextEntry = false,
  leftIcon,
  rightIcon,
  editable = true,
  inputRef,
  onFocus,
  onBlur,
  accessibilityLabel,
  style,
  inputStyle,
  ...rest
}) {
  const { colors, fonts, motion, radius, spacing } = useTheme();
  const osReducedMotion = useReducedMotion();
  const userReduceMotion = usePreferencesStore((s) => s.reduceMotion);
  const reducedMotion = Boolean(osReducedMotion || userReduceMotion);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);

  const isFloated = focused || Boolean(value && String(value).length > 0);
  const floatAnim = useSharedValue(isFloated ? 1 : 0);
  const focusAnim = useSharedValue(0);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    floatAnim.value = withTiming(isFloated ? 1 : 0, {
      duration: reducedMotion ? 0 : motion.durations.fast,
    });
  }, [isFloated, floatAnim, motion.durations.fast, reducedMotion]);

  useEffect(() => {
    focusAnim.value = withTiming(focused ? 1 : 0, {
      duration: reducedMotion ? 0 : motion.durations.fast,
    });
  }, [focused, focusAnim, motion.durations.fast, reducedMotion]);

  useEffect(() => {
    if (error) {
      triggerHaptic('error');
      if (!reducedMotion) {
        shakeX.value = withSequence(
          withTiming(-7, { duration: 45 }),
          withTiming(7, { duration: 45 }),
          withTiming(-5, { duration: 45 }),
          withTiming(5, { duration: 45 }),
          withTiming(0, { duration: 45 })
        );
      }
    }
  }, [error, shakeX, reducedMotion]);

  const containerStyle = useAnimatedStyle(() => {
    const borderColor = error
      ? colors.danger
      : interpolateColor(focusAnim.value, [0, 1], [colors.border, colors.brandDark]);
    return {
      borderColor,
      transform: [{ translateX: shakeX.value }],
    };
  });

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(floatAnim.value, [0, 1], [0, -13]) },
      { scale: interpolate(floatAnim.value, [0, 1], [1, 0.78]) },
    ],
    color: error
      ? colors.danger
      : interpolateColor(focusAnim.value, [0, 1], [colors.inkMuted, colors.brandDark]),
  }));

  const labelOffsetLeft = leftIcon ? 42 : spacing.base;

  return (
    <View style={[styles.wrapper, style]}>
      <Animated.View
        style={[
          styles.fieldBox,
          {
            backgroundColor: editable ? colors.surface : colors.surfaceMuted,
            borderRadius: radius.md,
            borderWidth: focused || error ? 1.75 : 1.2,
          },
          containerStyle,
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}

        <View style={styles.inputArea}>
          {label ? (
            <Animated.Text
              numberOfLines={1}
              style={[
                styles.floatingLabel,
                {
                  fontFamily: fonts.bodyMedium,
                  left: 0,
                  transformOrigin: 'left center',
                },
                labelStyle,
              ]}
            >
              {label}
            </Animated.Text>
          ) : null}

          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            editable={editable}
            placeholder={isFloated ? placeholder : ''}
            placeholderTextColor={colors.inkMuted}
            secureTextEntry={hidden}
            selectionColor={colors.brandDark}
            accessibilityLabel={accessibilityLabel || label}
            style={[
              styles.input,
              {
                fontFamily: fonts.bodyMedium,
                color: colors.ink,
                paddingTop: label ? 16 : 0,
              },
              inputStyle,
            ]}
            {...rest}
          />
        </View>

        {secureTextEntry ? (
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              setHidden((prev) => !prev);
            }}
            hitSlop={10}
            style={styles.rightIcon}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            {hidden ? (
              <Eye size={18} color={colors.inkMuted} />
            ) : (
              <EyeOff size={18} color={colors.inkMuted} />
            )}
          </Pressable>
        ) : rightIcon ? (
          <View style={[styles.rightIcon, { marginLeft: labelOffsetLeft ? 4 : 0 }]}>{rightIcon}</View>
        ) : null}
      </Animated.View>

      {error ? (
        <Text variant="caption" color={colors.danger} style={styles.feedbackText}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" muted style={styles.feedbackText}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  fieldBox: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  leftIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputArea: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 54,
  },
  floatingLabel: {
    position: 'absolute',
    fontSize: 15,
  },
  input: {
    fontSize: 15,
    paddingVertical: 6,
  },
  rightIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackText: {
    paddingHorizontal: 4,
  },
});
