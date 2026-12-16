import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Interactive list row with left/right slots, optional chevron, and press feedback.
 * @param {Object} props
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {import('react').ReactNode} [props.left]
 * @param {import('react').ReactNode} [props.right]
 * @param {boolean} [props.showChevron=false]
 * @param {() => void} [props.onPress]
 */
export function ListItem({
  title,
  subtitle,
  left,
  right,
  showChevron = false,
  onPress,
  style,
}) {
  const { colors, fonts, motion, radius, spacing } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const body = (
    <View
      style={[
        styles.row,
        {
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.base,
          borderRadius: radius.md,
        },
      ]}
    >
      {left ? <View style={styles.left}>{left}</View> : null}
      <View style={styles.center}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" muted numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
      {showChevron ? <ChevronRight size={18} color={colors.inkMuted} /> : null}
    </View>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        onPressIn={() => {
          scale.value = withSpring(0.985, motion.springs.snappy);
        }}
        onPressOut={() => {
          scale.value = withSpring(1, motion.springs.snappy);
        }}
        onPress={() => {
          triggerHaptic('tap');
          onPress();
        }}
        style={[animatedStyle, style]}
      >
        {body}
      </AnimatedPressable>
    );
  }

  return <View style={style}>{body}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  left: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    gap: 2,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
