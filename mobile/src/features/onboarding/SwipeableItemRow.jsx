import { Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Swipe-to-delete row with Gesture Handler pan plus an accessible tap trash button.
 */
export function SwipeableItemRow({
  title,
  subtitle,
  rightText,
  onDelete,
  accessibilityLabel,
}) {
  const { colors, fonts, radius } = useTheme();
  const translateX = useSharedValue(0);
  const DELETE_THRESHOLD = -84;

  const handleConfirmDelete = () => {
    triggerHaptic('warning');
    onDelete?.();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      if (e.translationX <= 0) {
        translateX.value = Math.max(-110, e.translationX);
      } else {
        translateX.value = Math.min(0, e.translationX * 0.25);
      }
    })
    .onEnd(() => {
      if (translateX.value <= DELETE_THRESHOLD) {
        translateX.value = withSpring(-82, { damping: 16, stiffness: 180 });
      } else {
        translateX.value = withSpring(0, { damping: 16, stiffness: 180 });
      }
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={[styles.container, { borderRadius: radius.md }]}>
      <Pressable
        onPress={handleConfirmDelete}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${title}`}
        style={[styles.deleteAction, { backgroundColor: colors.danger, borderRadius: radius.md }]}
      >
        <Trash2 size={16} color={colors.white} />
        <Text variant="caption" style={{ color: colors.white, fontFamily: fonts.bodyBold }}>
          Delete
        </Text>
      </Pressable>

      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            styles.rowCard,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radius.md,
            },
            rowStyle,
          ]}
        >
          <View style={styles.leftText} accessibilityLabel={accessibilityLabel || title}>
            <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="caption" muted numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.rightCluster}>
            {rightText ? (
              <Text variant="bodySmall" tabular style={{ fontFamily: fonts.bodyBold }}>
                {rightText}
              </Text>
            ) : null}
            <Pressable
              onPress={handleConfirmDelete}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${title}`}
              style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1, padding: 4 }]}
            >
              <Trash2 size={15} color={colors.danger} />
            </Pressable>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  deleteAction: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    gap: 5,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    gap: 10,
  },
  leftText: {
    flex: 1,
    gap: 2,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
