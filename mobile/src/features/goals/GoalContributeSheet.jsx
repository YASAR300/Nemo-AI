import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { goalApi, invalidateFinanceQueries, normalizeApiError } from '@/api';
import { Button, Chip, Input, SegmentedControl, Sheet, Text, showToast } from '@/components/ui';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Add or withdraw money from a savings goal, firing milestone nudges at 25/50/75/100%.
 */
export function GoalContributeSheet({
  sheetRef,
  goal,
  initialMode = 'add',
  currency = 'INR',
  onGoalReached,
}) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState(initialMode);
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setMode(initialMode === 'withdraw' ? 'withdraw' : 'add');
    setAmountStr('');
    setNote('');
    setErrMsg('');
  }, [goal?.id, initialMode]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!goal) throw new Error('Select a goal first.');
      const amt = Number(String(amountStr).replace(/,/g, ''));
      if (!Number.isFinite(amt) || amt <= 0) {
        throw new Error('Enter an amount greater than 0.');
      }
      if (mode === 'withdraw' && amt > Number(goal.currentAmount || 0)) {
        throw new Error('You cannot withdraw more than is currently saved.');
      }
      return goalApi.addContribution(goal.id, {
        amount: mode === 'withdraw' ? -amt : amt,
        note: note.trim() || null,
      });
    },
    onSuccess: async (res) => {
      await invalidateFinanceQueries(queryClient);
      sheetRef.current?.dismiss();

      if (res?.milestoneHit === 100) {
        triggerHaptic('success');
        useNemo.getState().react({
          mood: 'celebrate',
          title: 'Goal reached!',
          message: `You hit 100% on ${res.goal.name}!`,
        });
        onGoalReached?.(res.goal);
      } else if (res?.milestoneHit) {
        triggerHaptic('success');
        showToast.success(
          `${res.milestoneHit}% milestone reached!`,
          `Awesome progress on ${res.goal.name}.`
        );
      } else {
        triggerHaptic('success');
        showToast.success(
          mode === 'withdraw' ? 'Withdrawn' : 'Contribution saved!',
          `${formatCurrency(res.goal.currentAmount, { currency })} saved so far.`
        );
      }
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setErrMsg(norm?.message || err?.message || 'Could not update goal.');
    },
  });

  if (!goal) return null;

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={['64%']}
      title={`${goal.icon || '🎯'} ${goal.name}`}
      subtitle={`Saved ${formatCurrency(goal.currentAmount, { currency })} of ${formatCurrency(goal.targetAmount, { currency })}`}
    >
      <View style={{ gap: spacing.base }}>
        <SegmentedControl
          options={[
            { label: 'Add money', value: 'add' },
            { label: 'Withdraw', value: 'withdraw' },
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v);
            setErrMsg('');
          }}
        />

        <View style={styles.chipRow}>
          {[500, 1000, 5000].map((v) => (
            <Chip
              key={String(v)}
              label={`${mode === 'withdraw' ? '-' : '+'}${formatCurrency(v, { currency, compact: true })}`}
              onPress={() => {
                setAmountStr(String(v));
                if (errMsg) setErrMsg('');
              }}
            />
          ))}
        </View>

        <Input
          label={mode === 'withdraw' ? 'Amount to withdraw' : 'Amount to add'}
          value={amountStr}
          onChangeText={(t) => {
            setAmountStr(t.replace(/[^0-9.]/g, ''));
            if (errMsg) setErrMsg('');
          }}
          keyboardType="decimal-pad"
          placeholder="1000"
        />

        <Input
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Monthly auto-save"
        />

        {errMsg ? (
          <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
            {errMsg}
          </Text>
        ) : null}

        <Button
          title={mode === 'withdraw' ? 'Withdraw funds' : 'Add to goal'}
          variant={mode === 'withdraw' ? 'secondary' : 'primary'}
          size="lg"
          fullWidth
          loading={mutation.isPending}
          disabled={mutation.isPending}
          onPress={() => mutation.mutate()}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
