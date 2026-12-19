import { ArrowDownLeft, ArrowUpRight, ChevronRight, FileUp, Sparkles } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, CategoryIcon, Divider, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/**
 * Quick action pills + recent 5 transactions card.
 */
export const QuickActionsAndRecent = memo(function QuickActionsAndRecent({
  currency = 'INR',
  recentTransactions = [],
  onQuickAction,
  onSeeAll,
}) {
  const { colors, fonts } = useTheme();

  const actions = [
    {
      key: 'expense',
      label: 'Expense',
      Icon: ArrowUpRight,
      bg: colors.dangerSoft,
      fg: colors.danger,
    },
    {
      key: 'income',
      label: 'Income',
      Icon: ArrowDownLeft,
      bg: colors.brandSoft,
      fg: colors.success,
    },
    {
      key: 'statement',
      label: 'Statement',
      Icon: FileUp,
      bg: colors.surfaceMuted,
      fg: LIGHT_BLACK,
    },
    {
      key: 'ask',
      label: 'Ask Nemo',
      Icon: Sparkles,
      bg: LIGHT_BLACK,
      fg: colors.accent,
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      {/* Quick actions row */}
      <View style={styles.actionsRow}>
        {actions.map((a) => {
          const Icon = a.Icon;
          return (
            <Pressable
              key={a.key}
              onPress={() => {
                triggerHaptic('tap');
                onQuickAction?.(a.key);
              }}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              style={styles.actionPressable}
            >
              <Card variant="solid" elevation="sm" padding={10} style={styles.actionTileCard}>
                <View style={styles.actionInner}>
                  <View style={[styles.actionIconCircle, { backgroundColor: a.bg }]}>
                    <Icon size={17} color={a.fg} strokeWidth={2.2} />
                  </View>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                    style={{
                      fontFamily: fonts.bodySemiBold,
                      fontSize: 11.5,
                      color: '#16191D',
                      marginTop: 7,
                      textAlign: 'center',
                    }}
                  >
                    {a.label}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      {/* Recent transactions */}
      <Card variant="solid" elevation="sm" padding={18}>
        <View style={styles.headerRow}>
          <View>
            <Text variant="h3">Recent activity</Text>
            <Text variant="caption" color={colors.inkMuted}>
              Latest verified movements
            </Text>
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              onSeeAll?.();
            }}
            hitSlop={8}
            style={styles.seeAllBtn}
          >
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: LIGHT_BLACK }}>
              See all
            </Text>
            <ChevronRight size={14} color={LIGHT_BLACK} />
          </Pressable>
        </View>

        {recentTransactions.length === 0 ? (
          <View style={styles.emptyTx}>
            <Text variant="bodySmall" color={colors.inkMuted} style={{ textAlign: 'center' }}>
              No transactions in this month yet. Tap Statement above to import a bank PDF in seconds.
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 10 }}>
            {recentTransactions.map((tx, idx) => {
              const isIncome = tx.type === 'income';
              return (
                <View key={tx.id}>
                  <View style={styles.txRow}>
                    <CategoryIcon slug={tx.categorySlug} color={tx.categoryColor} size={38} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: fonts.bodySemiBold,
                          fontSize: 14,
                          color: '#16191D',
                        }}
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
                        fontSize: 14.5,
                        color: isIncome ? colors.success : '#16191D',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, { currency })}
                    </Text>
                  </View>
                  {idx < recentTransactions.length - 1 ? <Divider /> : null}
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </View>
  );
});

const styles = StyleSheet.create({
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionPressable: {
    flex: 1,
    minWidth: 0,
  },
  actionTileCard: {
    borderRadius: 18,
  },
  actionInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  actionIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  emptyTx: {
    paddingVertical: 20,
    paddingHorizontal: 8,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
  },
});
