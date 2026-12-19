import { ChevronRight } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Card, CategoryIcon, ProgressBar, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { BasisBadge } from './BasisBadge';

/**
 * Horizontal carousel of category budget progress cards (green <75%, amber 75-100%, red >100%).
 */
export const BudgetCarousel = memo(function BudgetCarousel({
  currency = 'INR',
  budget,
  onPressSeePlan,
  onOpenLegend,
}) {
  const { colors, fonts, shadows } = useTheme();
  const categories = budget?.categories || [];
  const totalAllocated = Number(budget?.total?.amount || 0);
  const totalSpent = Number(budget?.spent?.amount || 0);

  return (
    <View>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Text variant="h3">Monthly budgets</Text>
          <BasisBadge basis={budget?.total?.basis || 'estimate'} compact onPress={onOpenLegend} />
        </View>
        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onPressSeePlan?.();
          }}
          hitSlop={8}
          style={styles.linkBtn}
        >
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.brandDark }}>
            Plan
          </Text>
          <ChevronRight size={14} color={colors.brandDark} />
        </Pressable>
      </View>

      {totalAllocated > 0 ? (
        <Text variant="caption" color={colors.inkMuted} style={{ marginTop: 2, marginBottom: 10 }}>
          {formatCurrency(totalSpent, currency)} spent of {formatCurrency(totalAllocated, currency)} cap
        </Text>
      ) : null}

      {categories.length === 0 ? (
        <Card
          variant="solid"
          elevation="none"
          padding={14}
          style={{ borderColor: colors.border, backgroundColor: colors.surface }}
        >
          <Text variant="bodySmall" color={colors.inkMuted}>
            No category limits configured yet. Open Plan to customize monthly limits.
          </Text>
        </Card>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselContent}
        >
          {categories.map((cat) => {
            const pct = Number(cat.pct || 0);
            const statusColor =
              pct > 100
                ? colors.danger
                : pct >= 75
                  ? colors.warning
                  : colors.success;
            const statusTone =
              pct > 100 ? 'danger' : pct >= 75 ? 'warning' : 'success';
            const statusText =
              pct > 100 ? `${Math.round(pct)}% over` : `${Math.round(pct)}%`;

            return (
              <Card
                key={cat.categoryId || cat.slug}
                variant="solid"
                elevation="sm"
                padding={14}
                style={[
                  styles.card,
                  {
                    borderColor: colors.border,
                    borderWidth: 1,
                    backgroundColor: colors.surface,
                    ...shadows.sm,
                  },
                ]}
              >
                <View style={styles.cardTop}>
                  <CategoryIcon slug={cat.slug} color={cat.color} size={36} />
                  <Badge label={statusText} tone={statusTone} />
                </View>

                <Text variant="label" numberOfLines={1} style={{ marginTop: 10 }}>
                  {cat.name}
                </Text>

                <View style={styles.amountRow}>
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 15,
                      color: colors.ink,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatCurrency(cat.spent, currency, { compact: true })}
                  </Text>
                  <Text variant="caption" color={colors.inkMuted}>
                    / {formatCurrency(cat.allocated, currency, { compact: true })}
                  </Text>
                </View>

                <ProgressBar
                  progress={cat.allocated > 0 ? cat.spent / cat.allocated : 0}
                  height={7}
                  color={statusColor}
                  style={{ marginTop: 10 }}
                />

                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: fonts.bodyMedium,
                    fontSize: 11,
                    color: cat.remaining < 0 ? colors.danger : colors.inkMuted,
                    marginTop: 7,
                  }}
                >
                  {cat.remaining < 0
                    ? `${formatCurrency(Math.abs(cat.remaining), currency)} over`
                    : `${formatCurrency(cat.remaining, currency)} left`}
                </Text>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  carouselContent: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  card: {
    width: 184,
    borderRadius: 20,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 4,
  },
});
