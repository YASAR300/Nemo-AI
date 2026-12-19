import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { budgetApi, invalidateFinanceQueries, normalizeApiError } from '@/api';
import { Button, CategoryIcon, Chip, Input, ProgressBar, Sheet, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Interactive budget editor sheet with slider track, quick steps, and exact amount input
 * for either a category budget or the overall monthly cap.
 */
export function BudgetEditSheet({ sheetRef, month, currency = 'INR', targetCategory, totalCap = 0, onAskNemo }) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();

  const isTotalMode = !targetCategory;
  const initialVal = isTotalMode ? Number(totalCap || 0) : Number(targetCategory?.allocated || 0);
  const [amount, setAmount] = useState(initialVal);
  const [trackWidth, setTrackWidth] = useState(260);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setAmount(isTotalMode ? Number(totalCap || 0) : Number(targetCategory?.allocated || 0));
    setErrMsg('');
  }, [isTotalMode, targetCategory, totalCap]);

  const maxSlider = Math.max(
    isTotalMode ? 150000 : 40000,
    Math.ceil(Math.max(initialVal, amount) * 1.5 / 1000) * 1000
  );

  const handleTrackTouch = (evt) => {
    if (trackWidth <= 0) return;
    const x = Math.max(0, Math.min(trackWidth, evt.nativeEvent.locationX));
    const ratio = x / trackWidth;
    const step = isTotalMode ? 500 : 100;
    const next = Math.round((ratio * maxSlider) / step) * step;
    setAmount(next);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error('Enter a valid non-negative amount.');
      }
      if (isTotalMode) {
        return budgetApi.upsertMonth(month, { totalAmount: amount });
      }
      return budgetApi.upsertMonth(month, {
        categories: [{ categoryId: targetCategory.categoryId, allocatedAmount: amount }],
      });
    },
    onSuccess: async () => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success('Budget updated', 'Dashboard and projections refreshed.');
      sheetRef.current?.dismiss();
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setErrMsg(norm?.message || err?.message || 'Could not save budget.');
    },
  });

  const stepValues = isTotalMode ? [-5000, -1000, 1000, 5000] : [-1000, -500, 500, 1000];

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={['62%']}
      title={isTotalMode ? 'Edit total monthly budget' : `Edit ${targetCategory?.name} limit`}
      subtitle={
        isTotalMode
          ? 'Sets your overall spending cap for the month'
          : `Currently spent: ${formatCurrency(targetCategory?.spent || 0, { currency })}`
      }
    >
      <View style={{ gap: spacing.base }}>
        {!isTotalMode && targetCategory ? (
          <View style={styles.catRow}>
            <CategoryIcon slug={targetCategory.slug} color={targetCategory.color} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 22, color: '#16191D' }}>
                {formatCurrency(amount, { currency })}
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                {amount === 0 ? 'No limit set' : `Spent ${formatCurrency(targetCategory.spent || 0, { currency })}`}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 28, color: '#16191D' }}>
            {formatCurrency(amount, { currency })}
          </Text>
        )}

        {/* Interactive slider track */}
        <Pressable
          onPress={handleTrackTouch}
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          style={styles.sliderTouch}
          accessibilityLabel="Budget limit slider"
        >
          <ProgressBar progress={maxSlider > 0 ? amount / maxSlider : 0} height={12} color="#22272B" />
        </Pressable>

        {/* Quick step chips */}
        <View style={styles.stepRow}>
          {stepValues.map((delta) => (
            <Chip
              key={String(delta)}
              label={`${delta > 0 ? '+' : ''}${formatCurrency(delta, { currency, compact: true })}`}
              onPress={() => setAmount((prev) => Math.max(0, prev + delta))}
            />
          ))}
        </View>

        <Input
          label="Exact monthly limit"
          value={String(Math.round(amount))}
          onChangeText={(t) => {
            const num = Number(t.replace(/[^0-9]/g, ''));
            setAmount(Number.isFinite(num) ? num : 0);
            if (errMsg) setErrMsg('');
          }}
          keyboardType="number-pad"
        />

        {errMsg ? (
          <Text variant="caption" color={colors.danger}>
            {errMsg}
          </Text>
        ) : null}

        <Button
          title="Save limit"
          size="lg"
          fullWidth
          loading={mutation.isPending}
          disabled={mutation.isPending}
          onPress={() => mutation.mutate()}
        />

        {onAskNemo ? (
          <Button
            title="Ask Nemo about this budget"
            variant="ghost"
            size="md"
            fullWidth
            leftIcon={<Sparkles size={16} color={colors.brandDark} />}
            onPress={() => {
              sheetRef.current?.dismiss();
              onAskNemo(targetCategory);
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sliderTouch: {
    paddingVertical: 10,
  },
  stepRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
