import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Interactive pill chip for filters, tags, and quick replies.
 * @param {Object} props
 * @param {string} props.label
 * @param {boolean} [props.selected=false]
 * @param {import('react').ReactNode} [props.icon]
 * @param {() => void} [props.onPress]
 */
export function Chip({ label, selected = false, icon, disabled = false, onPress, style }) {
  const { colors, fonts, motion, radius, spacing } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPressIn={() => {
        if (!disabled) scale.value = withSpring(0.95, motion.springs.snappy);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, motion.springs.snappy);
      }}
      onPress={() => {
        if (disabled) return;
        triggerHaptic('select');
        onPress?.();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.brandSoft : colors.surface,
          borderColor: selected ? colors.brandDark : colors.border,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md + 2,
          paddingVertical: spacing.sm,
          opacity: disabled ? 0.5 : 1,
        },
        animatedStyle,
        style,
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text
        variant="bodySmall"
        style={{
          fontFamily: selected ? fonts.bodyBold : fonts.bodySemiBold,
          color: selected ? colors.brandDark : colors.ink,
        }}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/**
 * ChoiceChip alias with check emphasis for multi/single-select forms.
 */
export function ChoiceChip(props) {
  return <Chip {...props} />;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.2,
    alignSelf: 'flex-start',
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
