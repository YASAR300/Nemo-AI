import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, CategoryIcon, Divider, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/**
 * Compact verified transactions preview card on the Money tab.
 */
export const RecentTransactionsPreview = memo(function RecentTransactionsPreview({
  currency = 'INR',
  transactions = [],
}) {
  const { colors, fonts } = useTheme();

  if (!transactions.length) return null;

  return (
    <Card variant="solid" elevation="sm" padding={16}>
      <View style={styles.header}>
        <View>
          <Text variant="h3">Verified ledger</Text>
          <Text variant="caption" color={colors.inkMuted}>
            Latest imported & confirmed entries
          </Text>
        </View>
        <Badge label={`${transactions.length} shown`} tone="success" dot />
      </View>

      <View style={{ marginTop: 10 }}>
        {transactions.map((tx, idx) => {
          const isIncome = tx.type === 'income';
          return (
            <View key={tx.id}>
              {idx > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <CategoryIcon slug={tx.categorySlug} color={tx.categoryColor} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: '#16191D' }}
                  >
                    {tx.merchant || tx.description || tx.categoryName}
                  </Text>
                  <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                    {tx.categoryName} · {formatShortDate(tx.occurredOn)}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: fonts.bodyBold,
                    fontSize: 14,
                    color: isIncome ? colors.success : '#16191D',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {isIncome ? '+' : '-'}
                  {formatCurrency(tx.amount, { currency })}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
});
