import { ChevronLeft, ChevronRight, Pencil, Sparkles } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Card, ProgressRing, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthTitle(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-').map(Number);
  return `${SHORT_MONTHS[(m || 1) - 1]} ${y}`;
}

/**
 * Total budget overview ring with month switcher, edit cap button, and Nemo suggestion trigger.
 */
export const BudgetTotalCard = memo(function BudgetTotalCard({
  month,
  currency = 'INR',
  budget,
  onPrevMonth,
  onNextMonth,
  disableNext = false,
  onEditTotal,
  onOpenSuggest,
}) {
  const { colors, fonts } = useTheme();
  const totalAmount = Number(budget?.totalAmount || 0);
  const totalSpent = Number(budget?.totalSpent || 0);
  const remaining = Number(budget?.remaining || 0);
  const pct = Math.min(999, Math.round(Number(budget?.pctUsed || 0)));
  const progress = totalAmount > 0 ? totalSpent / totalAmount : 0;

  const ringColor =
    budget?.status === 'over'
      ? colors.danger
      : budget?.status === 'warning'
        ? colors.warning
        : colors.success;

  return (
    <Card variant="solid" elevation="sm" padding={18}>
      {/* Month selector row */}
      <View style={styles.monthRow}>
        <View style={[styles.monthPill, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              onPrevMonth?.();
            }}
            hitSlop={8}
            style={styles.chevBtn}
            accessibilityLabel="Previous budget month"
          >
            <ChevronLeft size={16} color="#16191D" />
          </Pressable>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#16191D', minWidth: 74, textAlign: 'center' }}>
            {formatMonthTitle(month)}
          </Text>
          <Pressable
            onPress={() => {
              if (disableNext) return;
              triggerHaptic('select');
              onNextMonth?.();
            }}
            disabled={disableNext}
            hitSlop={8}
            style={[styles.chevBtn, disableNext && { opacity: 0.3 }]}
            accessibilityLabel="Next budget month"
          >
            <ChevronRight size={16} color="#16191D" />
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onEditTotal?.();
          }}
          style={[styles.editCapBtn, { borderColor: colors.border }]}
          accessibilityRole="button"
          accessibilityLabel="Edit monthly budget cap"
        >
          <Pencil size={13} color="#22272B" />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: '#22272B' }}>
            Edit cap
          </Text>
        </Pressable>
      </View>

      {/* Main Ring + Numbers */}
      <View style={styles.ringSection}>
        <ProgressRing progress={Math.min(1, progress)} size={120} strokeWidth={11} color={ringColor}>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 21, color: '#16191D' }}>
            {pct}%
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            used
          </Text>
        </ProgressRing>

        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Badge
            label={
              budget?.status === 'over'
                ? 'Over budget'
                : budget?.status === 'warning'
                  ? 'Getting close'
                  : 'On pace'
            }
            tone={budget?.status === 'over' ? 'danger' : budget?.status === 'warning' ? 'warning' : 'success'}
            dot
          />

          <Text style={{ fontFamily: fonts.displayBold, fontSize: 22, color: '#16191D', fontVariant: ['tabular-nums'] }}>
            {formatCurrency(Math.abs(remaining), { currency })}
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            {remaining < 0 ? 'over your ' : 'remaining of '}
            {formatCurrency(totalAmount, { currency })} total cap
          </Text>

          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#16191D' }}>
            Spent: {formatCurrency(totalSpent, { currency })}
          </Text>
        </View>
      </View>

      {/* Let Nemo suggest CTA */}
      <Pressable
        onPress={() => {
          triggerHaptic('tap');
          onOpenSuggest?.();
        }}
        style={styles.suggestBtn}
        accessibilityRole="button"
        accessibilityLabel="Let Nemo suggest a budget"
      >
        <Sparkles size={16} color={colors.accent} />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: '#FFFFFF' }}>
          Let Nemo suggest a budget
        </Text>
      </Pressable>
    </Card>
  );
});

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  chevBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
  },
  ringSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 18,
  },
  suggestBtn: {
    marginTop: 18,
    height: 46,
    borderRadius: 999,
    backgroundColor: '#22272B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
