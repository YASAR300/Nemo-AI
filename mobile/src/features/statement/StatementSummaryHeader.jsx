import { Calendar, Repeat, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedNumber, Badge, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

function StackedSegment({ widthPct, color, delay, reducedMotion }) {
  const widthVal = useSharedValue(reducedMotion ? widthPct : 0);

  useEffect(() => {
    if (reducedMotion) {
      widthVal.value = widthPct;
      return;
    }
    widthVal.value = withDelay(
      delay,
      withTiming(widthPct, { duration: 520, easing: Easing.out(Easing.cubic) })
    );
  }, [widthPct, delay, reducedMotion, widthVal]);

  const animStyle = useAnimatedStyle(() => ({
    width: `${Math.max(2, widthVal.value)}%`,
  }));

  return (
    <Animated.View
      style={[
        styles.barSegment,
        { backgroundColor: color },
        animStyle,
      ]}
    />
  );
}

/**
 * Rich statement summary header: period, opening/closing balance, total in/out/net,
 * animated top-5 categories stacked bar, and detected recurring subscriptions pill.
 */
export function StatementSummaryHeader({ statement, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const reducedMotion = useReducedMotion();
  const summary = statement?.summary || {};
  const topCategories = summary.topCategories || [];

  const totalIn = Number(summary.totalIn || 0);
  const totalOut = Number(summary.totalOut || 0);
  const net = Number(summary.net || totalIn - totalOut);
  const recurringCount = Number(summary.recurringCount || 0);

  const periodText =
    summary.periodStart && summary.periodEnd
      ? `${summary.periodStart} to ${summary.periodEnd}`
      : summary.periodStart || 'Statement period detected';

  const topSum = topCategories.reduce((acc, c) => acc + Number(c.total || 0), 0) || 1;

  return (
    <Card variant="gradient" padding={18} elevation="md">
      <View style={styles.wrap}>
        {/* Bank & Period Header */}
        <View style={styles.topMetaRow}>
          <View style={styles.bankCol}>
            <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
              {statement?.bankName || 'Bank Statement'}
              {statement?.accountLast4 ? ` ••${statement.accountLast4}` : ''}
            </Text>
            <View style={styles.periodRow}>
              <Calendar size={13} color={colors.inkMuted} />
              <Text variant="caption" muted>
                {periodText}
              </Text>
            </View>
          </View>
          <Badge label={`${summary.transactionCount || 0} txns`} tone="brand" />
        </View>

        {/* Opening / Closing Balance pills if extracted */}
        {statement?.openingBalance !== null || statement?.closingBalance !== null ? (
          <View style={styles.balancesRow}>
            {statement?.openingBalance !== null ? (
              <View style={[styles.balanceChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text variant="caption" muted style={{ fontSize: 11 }}>
                  Opening
                </Text>
                <Text variant="caption" style={{ fontFamily: fonts.bodyBold }}>
                  {formatCurrency(statement.openingBalance, { currency })}
                </Text>
              </View>
            ) : null}
            {statement?.closingBalance !== null ? (
              <View style={[styles.balanceChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text variant="caption" muted style={{ fontSize: 11 }}>
                  Closing
                </Text>
                <Text variant="caption" style={{ fontFamily: fonts.bodyBold }}>
                  {formatCurrency(statement.closingBalance, { currency })}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Money In / Out / Net */}
        <View style={[styles.metricsGrid, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
          <View style={styles.metricCell}>
            <View style={styles.metricHead}>
              <TrendingUp size={13} color={colors.success} />
              <Text variant="caption" muted style={{ fontSize: 11 }}>
                Money In
              </Text>
            </View>
            <AnimatedNumber
              value={totalIn}
              currency={currency}
              variant="h3"
              color={colors.success}
              style={{ fontSize: 16 }}
            />
          </View>

          <View style={[styles.vertDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricCell}>
            <View style={styles.metricHead}>
              <TrendingDown size={13} color={colors.danger} />
              <Text variant="caption" muted style={{ fontSize: 11 }}>
                Money Out
              </Text>
            </View>
            <AnimatedNumber
              value={totalOut}
              currency={currency}
              variant="h3"
              color={colors.ink}
              style={{ fontSize: 16 }}
            />
          </View>

          <View style={[styles.vertDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricCell}>
            <Text variant="caption" muted style={{ fontSize: 11 }}>
              Net Cashflow
            </Text>
            <AnimatedNumber
              value={net}
              currency={currency}
              showSign
              variant="h3"
              color={net >= 0 ? colors.brandDark : colors.danger}
              style={{ fontSize: 16 }}
            />
          </View>
        </View>

        {/* Top 5 Categories Animated Stacked Bar */}
        {topCategories.length > 0 ? (
          <View style={styles.catSection}>
            <View style={styles.catHeader}>
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
                Top spending categories
              </Text>
              {recurringCount > 0 ? (
                <View style={[styles.recurringPill, { backgroundColor: colors.brandSoft }]}>
                  <Repeat size={12} color={colors.brandDark} />
                  <Text variant="caption" style={{ color: colors.brandDark, fontFamily: fonts.bodyBold, fontSize: 11 }}>
                    {recurringCount} recurring detected
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={[styles.stackedTrack, { backgroundColor: colors.surfaceMuted }]}>
              {topCategories.map((cat, idx) => (
                <StackedSegment
                  key={cat.slug}
                  widthPct={(Number(cat.total || 0) / topSum) * 100}
                  color={cat.color || colors.brand}
                  delay={idx * 70}
                  reducedMotion={reducedMotion}
                />
              ))}
            </View>

            <View style={styles.legendRow}>
              {topCategories.map((cat) => (
                <View key={cat.slug} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: cat.color || colors.brand }]} />
                  <Text variant="caption" style={{ fontSize: 11 }}>
                    {cat.name}{' '}
                    <Text variant="caption" muted style={{ fontSize: 11 }}>
                      {formatCurrency(cat.total, { currency, compact: true })}
                    </Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  bankCol: {
    flex: 1,
    gap: 3,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  balancesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  balanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  metricsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vertDivider: {
    width: 1,
    height: 30,
  },
  catSection: {
    gap: 8,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recurringPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stackedTrack: {
    height: 12,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  barSegment: {
    height: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
});
