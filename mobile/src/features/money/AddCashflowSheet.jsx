import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { profileApi, queryKeys } from '@/api';
import { Button, Chip, Input, SegmentedControl, Sheet, showToast, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const INCOME_TYPES = [
  { label: 'Salary', value: 'salary' },
  { label: 'Freelance', value: 'freelance' },
  { label: 'Business', value: 'business' },
  { label: 'Bonus', value: 'bonus' },
];

const RECURRING_KINDS = [
  { label: 'Subscription', value: 'subscription' },
  { label: 'Bill', value: 'bill' },
  { label: 'Rent', value: 'rent' },
  { label: 'EMI', value: 'emi' },
];

const FREQUENCIES = [
  { label: 'Monthly', value: 'monthly' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Yearly', value: 'yearly' },
];

/**
 * Bottom sheet to add a new Income Source or Recurring Bill/Subscription live.
 */
export function AddCashflowSheet({ sheetRef, initialMode = 'income' }) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [incomeType, setIncomeType] = useState('salary');
  const [recurringKind, setRecurringKind] = useState('subscription');
  const [frequency, setFrequency] = useState('monthly');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setMode(initialMode === 'recurring' ? 'recurring' : 'income');
    setErrorMsg('');
  }, [initialMode]);

  const resetForm = () => {
    setName('');
    setAmountText('');
    setErrorMsg('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const cleanName = name.trim();
      const amount = Number(String(amountText).replace(/,/g, ''));
      if (!cleanName) throw new Error('Please enter a name.');
      if (!Number.isFinite(amount) || amount <= 0) throw new Error('Please enter an amount greater than 0.');

      if (mode === 'income') {
        return profileApi.createIncomeSource({
          name: cleanName,
          type: incomeType,
          amount,
          frequency,
          source: 'manual',
        });
      }
      return profileApi.createRecurringItem({
        name: cleanName,
        kind: recurringKind,
        amount,
        frequency,
        source: 'manual',
      });
    },
    onSuccess: async () => {
      triggerHaptic('success');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile.financial }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
      showToast.success(
        mode === 'income' ? 'Income source added' : 'Recurring item added',
        'Your monthly cushion and dashboard have been updated.'
      );
      resetForm();
      sheetRef.current?.dismiss();
    },
    onError: (err) => {
      triggerHaptic('error');
      setErrorMsg(err?.message || 'Could not save entry.');
    },
  });

  const typesList = mode === 'income' ? INCOME_TYPES : RECURRING_KINDS;

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={['72%']}
      title="Add cashflow stream"
      subtitle="Update your monthly income or regular bills"
      onDismiss={resetForm}
    >
      <View style={{ gap: spacing.md, marginTop: spacing.xs }}>
        <SegmentedControl
          options={[
            { label: 'Income source', value: 'income' },
            { label: 'Bill / Sub', value: 'recurring' },
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v);
            setErrorMsg('');
          }}
        />

        <Input
          label={mode === 'income' ? 'Income name (e.g. Monthly Salary)' : 'Bill or service name (e.g. Netflix)'}
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder={mode === 'income' ? 'Primary salary' : 'Spotify / Wi-Fi / Rent'}
        />

        <Input
          label="Amount"
          value={amountText}
          onChangeText={(t) => {
            setAmountText(t.replace(/[^0-9.]/g, ''));
            if (errorMsg) setErrorMsg('');
          }}
          keyboardType="decimal-pad"
          placeholder="0"
        />

        <View>
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.inkMuted, marginBottom: 8 }}>
            {mode === 'income' ? 'Income type' : 'Category'}
          </Text>
          <View style={styles.chipRow}>
            {typesList.map((item) => (
              <Chip
                key={item.value}
                label={item.label}
                selected={mode === 'income' ? incomeType === item.value : recurringKind === item.value}
                onPress={() =>
                  mode === 'income' ? setIncomeType(item.value) : setRecurringKind(item.value)
                }
              />
            ))}
          </View>
        </View>

        <View>
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.inkMuted, marginBottom: 8 }}>
            Frequency
          </Text>
          <View style={styles.chipRow}>
            {FREQUENCIES.map((freq) => (
              <Chip
                key={freq.value}
                label={freq.label}
                selected={frequency === freq.value}
                onPress={() => setFrequency(freq.value)}
              />
            ))}
          </View>
        </View>

        {errorMsg ? (
          <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
            {errorMsg}
          </Text>
        ) : null}

        <Button
          title={mode === 'income' ? 'Save Income Source' : 'Save Recurring Item'}
          size="lg"
          fullWidth
          loading={mutation.isPending}
          onPress={() => mutation.mutate()}
          style={{ marginTop: 4 }}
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
