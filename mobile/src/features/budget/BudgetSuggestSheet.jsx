import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { budgetApi, invalidateFinanceQueries, queryKeys } from '@/api';
import { Nemo } from '@/components/nemo';
import { Badge, Button, CategoryIcon, Divider, Sheet, SkeletonRow, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Shows Nemo's before/after suggested budget (/budgets/suggest) with 1-tap apply.
 */
export function BudgetSuggestSheet({ sheetRef, month, currency = 'INR', enabled = false }) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();

  const suggestQuery = useQuery({
    queryKey: queryKeys.budgets.suggest(month),
    queryFn: () => budgetApi.suggest(month),
    enabled,
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      const data = suggestQuery.data;
      if (!data) return null;
      return budgetApi.upsertMonth(month, {
        totalAmount: data.totalAmount,
        categories: data.categories.map((c) => ({
          categoryId: c.categoryId,
          allocatedAmount: c.suggestedAmount,
        })),
      });
    },
    onSuccess: async () => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success('Smart budget applied!', 'Your category limits and pace tracking are live.');
      sheetRef.current?.dismiss();
    },
    onError: (err) => {
      triggerHaptic('error');
      showToast.error('Could not apply budget', err?.message);
    },
  });

  const data = suggestQuery.data;

  return (
    <Sheet
      ref={sheetRef}
      scrollable
      snapPoints={['84%']}
      title="Nemo's suggested budget"
      subtitle={data?.basisLabel || 'Analyzing your spending & estimates...'}
    >
      <View style={{ gap: spacing.base }}>
        {suggestQuery.isPending ? (
          <View style={{ gap: 10 }}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : data ? (
          <>
            {/* Before / After total comparison */}
            <View style={[styles.summaryBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
              <Nemo expression="saving" size={48} showShadow={false} interactive={false} />
              <View style={{ flex: 1 }}>
                <Badge label={data.basis.replace(/_/g, ' ')} tone="brand" dot />
                <View style={styles.totalDiffRow}>
                  <Text variant="bodySmall" color={colors.inkMuted}>
                    {formatCurrency(data.currentTotalAmount || 0, { currency, compact: true })}
                  </Text>
                  <ArrowRight size={14} color="#22272B" />
                  <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: '#16191D' }}>
                    {formatCurrency(data.totalAmount || 0, { currency })}
                  </Text>
                </View>
              </View>
            </View>

            <View>
              {(data.categories || []).map((c, idx) => (
                <View key={c.categoryId}>
                  {idx > 0 ? <Divider /> : null}
                  <View style={styles.catRow}>
                    <CategoryIcon slug={c.slug} color={c.color} size={34} />
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: '#16191D' }}>
                      {c.name}
                    </Text>
                    <Text variant="caption" color={colors.inkMuted}>
                      {formatCurrency(c.currentAllocated, { currency, compact: true })}
                    </Text>
                    <ArrowRight size={12} color={colors.inkMuted} />
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.success, fontVariant: ['tabular-nums'] }}>
                      {formatCurrency(c.suggestedAmount, { currency })}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <Button
              title="Accept & apply budget"
              size="lg"
              fullWidth
              leftIcon={<Sparkles size={17} color="#FFFFFF" />}
              loading={applyMutation.isPending}
              disabled={applyMutation.isPending}
              onPress={() => applyMutation.mutate()}
            />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  totalDiffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
});
