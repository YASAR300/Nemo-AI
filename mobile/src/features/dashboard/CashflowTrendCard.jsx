import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { BasisBadge } from './BasisBadge';

/**
 * 6-month grouped Income vs Expense bar chart using react-native-gifted-charts.
 */
export const CashflowTrendCard = memo(function CashflowTrendCard({
  currency = 'INR',
  trend = [],
  onOpenLegend,
}) {
  const { colors, fonts, shadows } = useTheme();
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, trend.length - 1));

  const hasValues = trend.some((t) => Number(t.income || 0) > 0 || Number(t.expense || 0) > 0);
  const maxVal = useMemo(() => {
    const peak = trend.reduce(
      (m, t) => Math.max(m, Number(t.income || 0), Number(t.expense || 0)),
      0
    );
    return peak > 0 ? Math.ceil(peak * 1.15) : 10000;
  }, [trend]);

  const barData = useMemo(() => {
    const list = [];
    trend.forEach((t, idx) => {
      list.push({
        value: Number(t.income || 0),
        label: t.label,
        spacing: 4,
        labelWidth: 32,
        labelTextStyle: {
          color: idx === selectedIdx ? colors.ink : colors.inkMuted,
          fontSize: 11,
          fontFamily: idx === selectedIdx ? fonts.bodyBold : fonts.bodyMedium,
        },
        frontColor: colors.brand,
        onPress: () => {
          triggerHaptic('select');
          setSelectedIdx(idx);
        },
      });
      list.push({
        value: Number(t.expense || 0),
        frontColor: colors.ink,
        onPress: () => {
          triggerHaptic('select');
          setSelectedIdx(idx);
        },
      });
    });
    return list;
  }, [colors.brand, colors.ink, colors.inkMuted, fonts.bodyBold, fonts.bodyMedium, selectedIdx, trend]);

  const activePoint = trend[selectedIdx] || trend[trend.length - 1];

  return (
    <Card
      variant="solid"
      elevation="sm"
      padding={18}
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        ...shadows.sm,
      }}
    >
      <View style={styles.headerRow}>
        <View>
          <Text variant="h3">6-month cashflow</Text>
          <Text variant="caption" color={colors.inkMuted}>
            Income vs expenses
          </Text>
        </View>
        <BasisBadge basis="actual" compact onPress={onOpenLegend} />
      </View>

      {!hasValues ? (
        <View style={styles.emptyBox}>
          <Text variant="bodySmall" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Once statements or transactions are logged, your 6-month cashflow trend will appear here.
          </Text>
        </View>
      ) : (
        <>
          {activePoint ? (
            <View style={[styles.callout, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.ink }}>
                {activePoint.label}:
              </Text>
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.brandDark }}>
                In {formatCurrency(activePoint.income, currency, { compact: true })}
              </Text>
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.inkMuted }}>
                ·
              </Text>
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.ink }}>
                Out {formatCurrency(activePoint.expense, currency, { compact: true })}
              </Text>
            </View>
          ) : null}

          <View style={styles.chartWrap}>
            <BarChart
              data={barData}
              barWidth={12}
              spacing={18}
              roundedTop
              hideRules={false}
              rulesColor={colors.border}
              rulesType="dashed"
              xAxisThickness={0}
              yAxisThickness={0}
              yAxisTextStyle={{
                color: colors.inkMuted,
                fontSize: 10,
                fontFamily: fonts.bodyMedium,
              }}
              noOfSections={3}
              maxValue={maxVal}
              formatYLabel={(v) => formatCurrency(Number(v || 0), currency, { compact: true })}
              isAnimated
              animationDuration={500}
              height={138}
              width={262}
            />
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: colors.brand }]} />
              <Text variant="caption" color={colors.inkMuted}>
                Money in
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: colors.ink }]} />
              <Text variant="caption" color={colors.inkMuted}>
                Money out
              </Text>
            </View>
          </View>
        </>
      )}
    </Card>
  );
});

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyBox: {
    paddingVertical: 26,
    paddingHorizontal: 10,
  },
  callout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 10,
  },
  chartWrap: {
    marginTop: 12,
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
});
