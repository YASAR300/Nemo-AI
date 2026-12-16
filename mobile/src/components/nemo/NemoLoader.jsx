import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { Nemo } from './Nemo';

const DEFAULT_LINES = [
  'Nemo is crunching the numbers...',
  'Checking your safe-to-spend cushion...',
  'Scanning recurring bills & payday timing...',
  'Almost ready for you...',
];

/**
 * Animated thinking Nemo loader with rotating friendly status messages.
 * @param {Object} props
 * @param {string[]} [props.messages]
 * @param {number} [props.size=100]
 */
export function NemoLoader({ messages = DEFAULT_LINES, size = 100, style }) {
  const { spacing } = useTheme();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [messages]);

  return (
    <View style={[styles.wrap, { gap: spacing.md }, style]}>
      <Nemo expression="thinking" mood="thinking" size={size} interactive={false} />
      <Animated.View key={index} entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)}>
        <Text variant="bodySmall" muted align="center">
          {messages[index]}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
});
