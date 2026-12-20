import { Pencil, Repeat, Trash2 } from 'lucide-react-native';
import { memo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { CategoryIcon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Swipeable transaction row with left-swipe delete, right-swipe edit, and long-press actions.
 */
export const TransactionRowItem = memo(function TransactionRowItem({
  item,
  currency = 'INR',
  onEdit,
  onDelete,
  onLongPress,
}) {
  const { colors, fonts } = useTheme();
  const swipeRef = useRef(null);
  const isIncome = item.type === 'income';

  const closeSwipe = () => {
    swipeRef.current?.close?.();
  };

  const renderLeftActions = () => (
    <Pressable
      onPress={() => {
        closeSwipe();
        triggerHaptic('select');
        onEdit?.(item);
      }}
      style={[styles.swipeAction, { backgroundColor: '#22272B' }]}
    >
      <Pencil size={17} color="#FFFFFF" />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
        Edit
      </Text>
    </Pressable>
  );

  const renderRightActions = () => (
    <Pressable
      onPress={() => {
        closeSwipe();
        triggerHaptic('warning');
        onDelete?.(item);
      }}
      style={[styles.swipeAction, { backgroundColor: colors.danger }]}
    >
      <Trash2 size={17} color="#FFFFFF" />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
        Delete
      </Text>
    </Pressable>
  );

  return (
    <Swipeable
      ref={swipeRef}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={renderLeftActions}
      renderRightActions={renderRightActions}
      onSwipeableOpen={(direction) => {
        // ReanimatedSwipeable passes swipe gesture direction ('right' reveals left Edit panel, 'left' reveals right Delete panel)
        if (direction === 'right') {
          closeSwipe();
          triggerHaptic('select');
          onEdit?.(item);
        } else if (direction === 'left') {
          closeSwipe();
          triggerHaptic('warning');
          onDelete?.(item);
        }
      }}
    >
      <Pressable
        onPress={() => {
          triggerHaptic('tap');
          onEdit?.(item);
        }}
        onLongPress={() => {
          triggerHaptic('heavy');
          onLongPress?.(item);
        }}
        delayLongPress={320}
        style={[
          styles.row,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${item.merchant || item.description}, ${formatCurrency(item.amount, { currency })}`}
      >
        <CategoryIcon slug={item.categorySlug} color={item.categoryColor} size={40} />

        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.titleLine}>
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                fontFamily: fonts.bodyBold,
                fontSize: 14,
                color: '#16191D',
              }}
            >
              {item.merchant || item.description || item.categoryName}
            </Text>
            {item.source === 'recurring' || item.recurringItemId ? (
              <View style={[styles.tagPill, { backgroundColor: colors.surfaceMuted }]}>
                <Repeat size={10} color={colors.inkMuted} />
                <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 9.5, color: colors.inkMuted }}>
                  Auto
                </Text>
              </View>
            ) : null}
          </View>

          <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {item.categoryName}
            {item.note ? ` · ${item.note}` : item.source === 'statement' ? ' · Bank PDF' : ''}
          </Text>
        </View>

        <Text
          style={{
            fontFamily: fonts.bodyBold,
            fontSize: 15,
            color: isIncome ? colors.success : '#16191D',
            fontVariant: ['tabular-nums'],
          }}
        >
          {isIncome ? '+' : '-'}
          {formatCurrency(item.amount, { currency })}
        </Text>
      </Pressable>
    </Swipeable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 66,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  swipeAction: {
    width: 78,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginHorizontal: 4,
  },
});
