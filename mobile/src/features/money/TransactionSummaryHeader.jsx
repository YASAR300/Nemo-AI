import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from '@/components/ui';
import { BasisBadge } from '@/features/dashboard/BasisBadge';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

/**
 * Period total summary card with proportional category color bar.
 */
export const TransactionSummaryHeader = memo(function TransactionSummaryHeader({
  currency = 'INR',
  type = 'expense',
  totalAmount = 0,
  count = 0,
  byCategory = [],
  dateFrom,
  dateTo,
}) {
  const { colors, fonts } = useTheme();
  const isIncome = type === 'income';
  const filteredCats = byCategory.filter((c) => c.type === type).slice(0, 5);
  const totalBar = filteredCats.reduce((s, c) => s + Number(c.amount || 0), 0) || 1;

  return (
    <Card variant="solid" elevation="sm" padding={16}>
      <View style={styles.topRow}>
        <View>
          <Text variant="caption" color={colors.inkMuted}>
            {isIncome ? 'Total received' : 'Total spent'}
            {dateFrom && dateTo ? ` · ${dateFrom.slice(5)} to ${dateTo.slice(5)}` : ''}
          </Text>
          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: 28,
              lineHeight: 34,
              color: isIncome ? colors.success : '#16191D',
              fontVariant: ['tabular-nums'],
              marginTop: 2,
            }}
          >
            {formatCurrency(totalAmount, { currency })}
          </Text>
        </View>

        <View style={styles.rightCol}>
          <BasisBadge basis="actual" compact />
          <Text variant="caption" color={colors.inkMuted} style={{ marginTop: 4 }}>
            {count} {count === 1 ? 'entry' : 'entries'}
          </Text>
        </View>
      </View>

      {filteredCats.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
            {filteredCats.map((cat) => {
              const pct = Math.max(4, Math.round((Number(cat.amount || 0) / totalBar) * 100));
              return (
                <View
                  key={cat.slug}
                  style={{
                    flex: pct,
                    height: '100%',
                    backgroundColor: cat.color || colors.brand,
                    borderRadius: 999,
                  }}
                />
              );
            })}
          </View>

          <View style={styles.legendWrap}>
            {filteredCats.slice(0, 3).map((cat) => (
              <View key={cat.slug} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: cat.color || colors.brand }]} />
                <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                  {cat.name.split('&')[0].trim()} {Math.round(cat.share || 0)}%
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 3,
  },
  legendWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
