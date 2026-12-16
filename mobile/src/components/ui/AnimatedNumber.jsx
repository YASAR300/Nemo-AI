import { useEffect, useState } from 'react';
import {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { formatCurrency } from '@/utils/currency';
import { Text } from './Text';

/**
 * Animated count-up/count-down numeric text with currency formatting and tabular digits.
 * @param {Object} props
 * @param {number} props.value
 * @param {string} [props.currency='INR']
 * @param {boolean} [props.compact=false]
 * @param {boolean} [props.showSign=false]
 * @param {number} [props.duration=550]
 * @param {'display' | 'h1' | 'h2' | 'h3' | 'numeric' | 'body'} [props.variant='display']
 */
export function AnimatedNumber({
  value = 0,
  currency = 'INR',
  compact = false,
  showSign = false,
  duration = 550,
  variant = 'display',
  formatter,
  color,
  style,
}) {
  const reducedMotion = useReducedMotion();
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const animatedVal = useSharedValue(target);
  const [displayValue, setDisplayValue] = useState(target);

  useEffect(() => {
    if (reducedMotion) {
      animatedVal.value = target;
      setDisplayValue(target);
      return;
    }
    animatedVal.value = withTiming(target, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
  }, [target, duration, reducedMotion, animatedVal]);

  useAnimatedReaction(
    () => Math.round(animatedVal.value),
    (rounded, prev) => {
      if (rounded !== prev) {
        runOnJS(setDisplayValue)(rounded);
      }
    },
    [animatedVal]
  );

  const text = formatter
    ? formatter(displayValue)
    : formatCurrency(displayValue, { currency, compact, showSign });

  return (
    <Text variant={variant} color={color} tabular style={style}>
      {text}
    </Text>
  );
}
