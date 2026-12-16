import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { getCurrencySymbol } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

/**
 * Large tabular money input with animated digit pop and currency prefix.
 * @param {Object} props
 * @param {string} [props.label]
 * @param {string} [props.value='']
 * @param {(next: string) => void} [props.onChangeText]
 * @param {string} [props.currency='INR']
 * @param {string} [props.error]
 */
export function AmountInput({
  label,
  value = '',
  onChangeText,
  currency = 'INR',
  error,
  placeholder = '0',
  style,
}) {
  const { colors, fonts, motion, radius, spacing } = useTheme();
  const [focused, setFocused] = useState(false);
  const symbol = getCurrencySymbol(currency);

  const digitScale = useSharedValue(1);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (!value) return;
    digitScale.value = withSequence(
      withTiming(1.035, { duration: 60 }),
      withSpring(1, motion.springs.snappy)
    );
  }, [value, digitScale, motion.springs.snappy]);

  useEffect(() => {
    if (error) {
      triggerHaptic('error');
      shakeX.value = withSequence(
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 45 }),
        withTiming(0, { duration: 45 })
      );
    }
  }, [error, shakeX]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: digitScale.value }],
  }));

  const handleChange = (raw) => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    onChangeText?.(normalized);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Text variant="label" muted style={styles.label}>
          {label}
        </Text>
      ) : null}

      <Animated.View
        style={[
          styles.box,
          {
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            borderColor: error ? colors.danger : focused ? colors.brandDark : colors.border,
            borderWidth: focused || error ? 1.75 : 1.2,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.base,
          },
          containerStyle,
        ]}
      >
        <Text
          style={{
            fontFamily: fonts.displaySemiBold,
            fontSize: 30,
            color: colors.brandDark,
          }}
        >
          {symbol}
        </Text>

        <Animated.View style={[styles.inputWrap, popStyle]}>
          <TextInput
            value={value}
            onChangeText={handleChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="decimal-pad"
            placeholder={placeholder}
            placeholderTextColor={colors.inkMuted}
            selectionColor={colors.brandDark}
            style={[
              styles.input,
              {
                fontFamily: fonts.displayBold,
                color: colors.ink,
              },
            ]}
          />
        </Animated.View>
      </Animated.View>

      {error ? (
        <Text variant="caption" color={colors.danger}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  label: {
    paddingHorizontal: 4,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWrap: {
    flex: 1,
  },
  input: {
    fontSize: 34,
    lineHeight: 40,
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
});
