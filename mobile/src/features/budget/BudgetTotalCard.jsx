import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Pencil, Sparkles } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ProgressRing, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthTitle(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-').map(Number);
  return `${SHORT_MONTHS[(m || 1) - 1]} ${y}`;
}

function getDaysRemainingInMonth(monthStr) {
  if (!monthStr) return 1;
  const [y, m] = monthStr.split('-').map(Number);
  const now = new Date();
  const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(y, m, 0).getDate();
  if (monthStr === curKey) return Math.max(1, daysInMonth - now.getDate() + 1);
  if (monthStr < curKey) return 0;
  return daysInMonth;
}

/**
 * Editorial dark-carbon total budget hero card with glowing ring, daily pace,
 * category mix strip, and inline Nemo suggestion action.
 */
export const BudgetTotalCard = memo(function BudgetTotalCard({
  month,
  currency = 'INR',
  budget,
  categories = [],
  onPrevMonth,
  onNextMonth,
  disableNext = false,
  onEditTotal,
  onOpenSuggest,
}) {
  const { colors, fonts, shadows } = useTheme();
  const totalAmount = Number(budget?.totalAmount || 0);
  const totalSpent = Number(budget?.totalSpent || 0);
  const remaining = Number(budget?.remaining || 0);
  const pct = Math.min(999, Math.round(Number(budget?.pctUsed || 0)));
  const progress = totalAmount > 0 ? totalSpent / totalAmount : 0;
  const daysLeft = getDaysRemainingInMonth(month);
  const dailySafe = remaining > 0 && daysLeft > 0 ? remaining / daysLeft : 0;

  const isOver = budget?.status === 'over';
  const isWarn = budget?.status === 'warning';

  const statusColor = isOver ? '#F57A78' : isWarn ? '#FFC857' : '#5EE396';
  const statusLabel = isOver ? 'Over cap' : isWarn ? 'Nearing cap' : 'On pace';

  const allocatedCats = (categories || []).filter((c) => Number(c.allocated || 0) > 0).slice(0, 6);

  return (
    <LinearGradient
      colors={['#2B3137', '#363E45', '#2E3B37']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.heroCard, shadows.md]}
    >
      {/* Top Row: Month Pill + Status + Edit Cap */}
      <View style={styles.topRow}>
        <View style={styles.monthPill}>
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              onPrevMonth?.();
            }}
            hitSlop={8}
            style={styles.chevBtn}
            accessibilityLabel="Previous budget month"
          >
            <ChevronLeft size={15} color="#E6ECE8" />
          </Pressable>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: '#FFFFFF', minWidth: 68, textAlign: 'center' }}>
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
            <ChevronRight size={15} color="#E6ECE8" />
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onEditTotal?.();
          }}
          style={styles.editCapPill}
          accessibilityRole="button"
          accessibilityLabel="Edit monthly budget cap"
        >
          <Pencil size={12} color="#FFFFFF" />
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' }}>
            Edit cap
          </Text>
        </Pressable>
      </View>

      {/* Main Figures + Animated Ring */}
      <View style={styles.mainSplit}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.statusChip}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: statusColor }}>
              {statusLabel}
            </Text>
          </View>

          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: 30,
              lineHeight: 36,
              color: '#FFFFFF',
              fontVariant: ['tabular-nums'],
              marginTop: 4,
            }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(Math.abs(remaining), { currency })}
          </Text>

          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#A7B5AE' }}>
            {isOver
              ? `over ${formatCurrency(totalAmount, { currency })} total cap`
              : `left of ${formatCurrency(totalAmount, { currency })} total cap`}
          </Text>

          <View style={styles.subStatsRow}>
            <View style={styles.subStatPill}>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 11, color: '#9DA9A4' }}>
                Spent{' '}
                <Text style={{ fontFamily: fonts.bodyBold, color: '#FFFFFF' }}>
                  {formatCurrency(totalSpent, { currency, compact: true })}
                </Text>
              </Text>
            </View>
            {daysLeft > 0 ? (
              <View style={styles.subStatPill}>
                <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 11, color: '#9DA9A4' }}>
                  {formatCurrency(dailySafe, { currency, compact: true })}/day ({daysLeft}d left)
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <ProgressRing
          progress={Math.min(1, progress)}
          size={92}
          strokeWidth={9}
          color={statusColor}
          trackColor="rgba(255,255,255,0.14)"
        >
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: '#FFFFFF' }}>
            {pct}%
          </Text>
          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 10, color: '#9DA9A4' }}>
            used
          </Text>
        </ProgressRing>
      </View>

      {/* Allocation visual bar across top budgeted categories */}
      {allocatedCats.length > 0 ? (
        <View style={styles.mixTrack}>
          {allocatedCats.map((cat) => (
            <View
              key={cat.categoryId}
              style={{
                flex: Math.max(1, Number(cat.allocated || 1)),
                height: '100%',
                backgroundColor: cat.color || colors.brand,
              }}
            />
          ))}
        </View>
      ) : null}

      {/* Suggest Budget CTA */}
      <Pressable
        onPress={() => {
          triggerHaptic('tap');
          onOpenSuggest?.();
        }}
        style={({ pressed }) => [
          styles.suggestBtn,
          { opacity: pressed ? 0.9 : 1 },
        ]}
        accessibilityRole="button"
      >
        <Sparkles size={15} color="#1E2429" />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#1E2429' }}>
          Let Nemo suggest a smart budget
        </Text>
      </Pressable>
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  chevBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  mainSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  subStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  subStatPill: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  mixTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  suggestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E8F7EF',
    borderRadius: 16,
    paddingVertical: 12,
    minHeight: 44,
  },
});
