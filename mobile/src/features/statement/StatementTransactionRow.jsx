import { AlertTriangle, Check, Repeat, Trash2 } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { CategoryIcon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Interactive transaction row for statement review:
 * - Tap to open EditTransactionSheet (or toggle checkbox when in selectionMode)
 * - Long-press to enter bulk multi-select mode
 * - Swipe left to exclude/delete
 */
export const StatementTransactionRow = memo(function StatementTransactionRow({
  item,
  currency = 'INR',
  selectionMode = false,
  selected = false,
  onPress,
  onLongPress,
  onDelete,
}) {
  const { colors, fonts, radius } = useTheme();
  const translateX = useSharedValue(0);

  const pan = Gesture.Pan()
    .enabled(!selectionMode)
    .activeOffsetX([-14, 14])
    .onUpdate((e) => {
      if (e.translationX <= 0) {
        translateX.value = Math.max(-96, e.translationX);
      } else {
        translateX.value = Math.min(0, e.translationX * 0.25);
      }
    })
    .onEnd(() => {
      if (translateX.value <= -54) {
        translateX.value = withSpring(-76, { damping: 16, stiffness: 180 });
      } else {
        translateX.value = withSpring(0, { damping: 16, stiffness: 180 });
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const isIncome = item.type === 'income';
  const amountPrefix = isIncome ? '+' : '-';
  const amountColor = isIncome ? colors.success : colors.ink;

  const handleTrash = () => {
    triggerHaptic('warning');
    translateX.value = withSpring(0, { damping: 18, stiffness: 200 });
    onDelete?.(item);
  };

  return (
    <View style={[styles.outer, { borderRadius: radius.md }]}>
      {!selectionMode ? (
        <Pressable
          onPress={handleTrash}
          accessibilityRole="button"
          accessibilityLabel={`Exclude ${item.merchant || item.description}`}
          style={[styles.deleteRail, { backgroundColor: colors.danger, borderRadius: radius.md }]}
        >
          <Trash2 size={16} color={colors.white} />
          <Text variant="caption" style={{ color: colors.white, fontFamily: fonts.bodyBold, fontSize: 11 }}>
            Remove
          </Text>
        </Pressable>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={cardStyle}>
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              onPress?.(item);
            }}
            onLongPress={() => {
              triggerHaptic('select');
              onLongPress?.(item);
            }}
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: selected ? colors.brandSoft : colors.surface,
                borderColor: selected
                  ? colors.brand
                  : item.needsReview
                    ? '#F4CE80'
                    : colors.border,
                borderRadius: radius.md,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            {selectionMode ? (
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: selected ? colors.brand : colors.surface,
                    borderColor: selected ? colors.brand : colors.border,
                  },
                ]}
              >
                {selected ? <Check size={13} color={colors.white} strokeWidth={3} /> : null}
              </View>
            ) : (
              <CategoryIcon slug={item.categorySlug} size={40} />
            )}

            <View style={styles.bodyCol}>
              <View style={styles.titleRow}>
                <Text
                  variant="bodySmall"
                  numberOfLines={1}
                  style={{ fontFamily: fonts.bodyBold, flex: 1 }}
                >
                  {item.merchant || item.description}
                </Text>
                {item.needsReview ? (
                  <View style={[styles.reviewPill, { backgroundColor: colors.warningSoft }]}>
                    <AlertTriangle size={10} color="#945B0A" />
                    <Text
                      variant="caption"
                      style={{ color: '#945B0A', fontFamily: fonts.bodyBold, fontSize: 10 }}
                    >
                      Review
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text variant="caption" muted numberOfLines={1}>
                {item.categoryName} • {item.description}
              </Text>

              {item.isRecurring ? (
                <View style={styles.recurringTag}>
                  <Repeat size={10} color={colors.brandDark} />
                  <Text variant="caption" style={{ color: colors.brandDark, fontSize: 10 }}>
                    Recurring
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.amountCol}>
              <Text
                variant="numeric"
                style={{
                  fontSize: 15,
                  color: amountColor,
                  fontFamily: fonts.displaySemiBold,
                }}
              >
                {amountPrefix}
                {formatCurrency(item.amount, { currency })}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    marginBottom: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  deleteRail: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 78,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  bodyCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  recurringTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
});
