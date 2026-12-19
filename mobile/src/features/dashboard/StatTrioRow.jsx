import { ArrowDownLeft, ArrowUpRight, PiggyBank } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { BasisBadge } from './BasisBadge';

function MiniSparkline({ values = [], color }) {
  const safeVals = values.length >= 2 ? values : [0, 0, 0];
  const width = 42;
  const height = 18;
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = max - min || 1;

  const points = safeVals
    .map((v, i) => {
      const x = (i / (safeVals.length - 1)) * (width - 4) + 2;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <Svg width={width} height={height}>
      <Polyline
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </Svg>
  );
}

/**
 * Income / Expenses / Savings stat trio with sparklines and unclipped BasisBadges.
 */
export const StatTrioRow = memo(function StatTrioRow({
  currency = 'INR',
  income,
  expenses,
  savings,
  trend = [],
  onOpenLegend,
}) {
  const { colors, fonts } = useTheme();

  const received = Number(income?.received?.amount || 0);
  const expected = Number(income?.expected?.amount || 0);
  const incomeDisplay = received > 0 ? received : expected;
  const incomeBasis = received > 0 ? 'actual' : 'estimate';

  const spent = Number(expenses?.spent?.amount || 0);
  const upcoming = Number(expenses?.upcomingCommitted?.amount || 0);
  const monthSaved = Number(savings?.thisMonthSaved?.amount || 0);
  const savingsRate = Number(savings?.savingsRate?.value || 0);

  const incomeSpark = trend.map((t) => Number(t.income || 0));
  const expenseSpark = trend.map((t) => Number(t.expense || 0));
  const savingsSpark = trend.map((t) => Number(t.income || 0) - Number(t.expense || 0));

  const cards = [
    {
      key: 'income',
      label: 'Income',
      value: formatCurrency(incomeDisplay, {
        currency,
        compact: Math.abs(incomeDisplay) >= 100000,
        decimals: 0,
      }),
      sub:
        received > 0 && expected > 0
          ? `Est ${formatCurrency(expected, { currency, compact: true })}`
          : 'Monthly in',
      basis: incomeBasis,
      color: colors.success,
      softBg: colors.brandSoft,
      Icon: ArrowDownLeft,
      spark: incomeSpark,
    },
    {
      key: 'expenses',
      label: 'Expenses',
      value: formatCurrency(spent, {
        currency,
        compact: Math.abs(spent) >= 100000,
        decimals: 0,
      }),
      sub:
        upcoming > 0
          ? `+${formatCurrency(upcoming, { currency, compact: true })} due`
          : 'Spent so far',
      basis: expenses?.spent?.basis || 'actual',
      color: colors.danger,
      softBg: colors.dangerSoft,
      Icon: ArrowUpRight,
      spark: expenseSpark,
    },
    {
      key: 'savings',
      label: 'Saved',
      value: formatCurrency(monthSaved, {
        currency,
        compact: Math.abs(monthSaved) >= 100000,
        decimals: 0,
      }),
      sub: `${savingsRate >= 0 ? savingsRate : 0}% rate`,
      basis: savings?.thisMonthSaved?.basis || 'estimate',
      color: '#22272B',
      softBg: colors.surfaceMuted,
      Icon: PiggyBank,
      spark: savingsSpark,
    },
  ];

  return (
    <View style={styles.row}>
      {cards.map((c) => {
        const Icon = c.Icon;
        return (
          <Card
            key={c.key}
            variant="solid"
            elevation="sm"
            padding={11}
            style={styles.card}
          >
            <View style={styles.topLine}>
              <View style={[styles.iconPill, { backgroundColor: c.softBg }]}>
                <Icon size={13} color={c.color} strokeWidth={2.3} />
              </View>
              <MiniSparkline values={c.spark} color={c.color} />
            </View>

            <Text
              numberOfLines={1}
              style={{
                fontFamily: fonts.bodyMedium,
                fontSize: 12,
                color: colors.inkMuted,
                marginTop: 9,
              }}
            >
              {c.label}
            </Text>

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{
                fontFamily: fonts.displaySemiBold,
                fontSize: 16.5,
                color: '#16191D',
                fontVariant: ['tabular-nums'],
                marginTop: 2,
              }}
            >
              {c.value}
            </Text>

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{
                fontFamily: fonts.bodyMedium,
                fontSize: 10.5,
                color: colors.inkMuted,
                marginTop: 2,
              }}
            >
              {c.sub}
            </Text>

            <View style={styles.basisRow}>
              <BasisBadge basis={c.basis} compact onPress={onOpenLegend} />
            </View>
          </Card>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    minWidth: 0,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  iconPill: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  basisRow: {
    marginTop: 9,
    alignItems: 'flex-start',
  },
});
