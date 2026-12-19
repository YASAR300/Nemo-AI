import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addMonths, format, setDate } from 'date-fns';
import { Calendar } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { invalidateFinanceQueries, normalizeApiError, profileApi, transactionApi } from '@/api';
import { Button, Chip, Input, Sheet, Switch, Text, showToast } from '@/components/ui';
import { QuickDateSheet } from '@/features/onboarding/QuickDateSheet';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const INCOME_SOURCES = [
  { label: 'Salary', value: 'salary', catSlug: 'salary' },
  { label: 'Freelance', value: 'freelance', catSlug: 'freelance' },
  { label: 'Business', value: 'business', catSlug: 'business' },
  { label: 'Rental', value: 'rental', catSlug: 'other_income' },
  { label: 'Investment', value: 'investment', catSlug: 'investments' },
  { label: 'Gift', value: 'gift', catSlug: 'other_income' },
  { label: 'Other', value: 'other', catSlug: 'other_income' },
];

const FREQUENCIES = [
  { label: 'One-time', value: 'one_time' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Bi-weekly', value: 'biweekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'yearly' },
];

/**
 * Bottom sheet to add expected recurring income or log a one-time income receipt.
 */
export function AddIncomeSheet({ sheetRef }) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();
  const dateSheetRef = useRef(null);

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const firstNextMonth = useMemo(
    () => format(setDate(addMonths(new Date(), 1), 1), 'yyyy-MM-dd'),
    []
  );

  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [sourceType, setSourceType] = useState('salary');
  const [frequency, setFrequency] = useState('monthly');
  const [nextPayDate, setNextPayDate] = useState(firstNextMonth);
  const [logNow, setLogNow] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetForm = () => {
    setName('');
    setAmountText('');
    setSourceType('salary');
    setFrequency('monthly');
    setNextPayDate(firstNextMonth);
    setLogNow(false);
    setErrorMsg('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const amount = Number(String(amountText).replace(/,/g, ''));
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Please enter an amount greater than 0.');
      }
      const sourceMeta = INCOME_SOURCES.find((s) => s.value === sourceType) || INCOME_SOURCES[0];
      const cleanName = name.trim() || sourceMeta.label;

      if (frequency === 'one_time' || logNow) {
        await transactionApi.create({
          type: 'income',
          amount,
          categorySlug: sourceMeta.catSlug,
          description: cleanName,
          merchant: cleanName,
          occurredOn: todayStr,
        });
      }

      if (frequency !== 'one_time') {
        await profileApi.createIncomeSource({
          name: cleanName,
          type: sourceType,
          amount,
          frequency,
          nextPayDate,
          source: 'manual',
          isActive: true,
        });
      }
    },
    onSuccess: async () => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success('Income saved', 'Your monthly cashflow and dashboard are updated.');
      resetForm();
      sheetRef.current?.dismiss();
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setErrorMsg(norm?.message || err?.message || 'Could not save income.');
    },
  });

  return (
    <>
      <Sheet
        ref={sheetRef}
        scrollable
        snapPoints={['85%']}
        title="Add income"
        subtitle="Track expected paychecks or log money received"
        onDismiss={resetForm}
      >
        <View style={{ gap: spacing.base }}>
          <Input
            label="Amount"
            value={amountText}
            onChangeText={(t) => {
              setAmountText(t.replace(/[^0-9.]/g, ''));
              if (errorMsg) setErrorMsg('');
            }}
            keyboardType="decimal-pad"
            placeholder="50000"
          />

          <Input
            label="Source name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Monthly Salary, Freelance Sprint"
          />

          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Source type
            </Text>
            <View style={styles.chipRow}>
              {INCOME_SOURCES.map((s) => (
                <Chip
                  key={s.value}
                  label={s.label}
                  selected={sourceType === s.value}
                  onPress={() => setSourceType(s.value)}
                />
              ))}
            </View>
          </View>

          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Frequency
            </Text>
            <View style={styles.chipRow}>
              {FREQUENCIES.map((f) => (
                <Chip
                  key={f.value}
                  label={f.label}
                  selected={frequency === f.value}
                  onPress={() => setFrequency(f.value)}
                />
              ))}
            </View>
          </View>

          {frequency !== 'one_time' ? (
            <>
              <View>
                <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
                  Next payday
                </Text>
                <View style={styles.chipRow}>
                  <Chip
                    label="Today"
                    selected={nextPayDate === todayStr}
                    onPress={() => setNextPayDate(todayStr)}
                  />
                  <Chip
                    label="1st next mo"
                    selected={nextPayDate === firstNextMonth}
                    onPress={() => setNextPayDate(firstNextMonth)}
                  />
                  <Chip
                    label={
                      nextPayDate !== todayStr && nextPayDate !== firstNextMonth
                        ? nextPayDate
                        : 'Pick date'
                    }
                    selected={nextPayDate !== todayStr && nextPayDate !== firstNextMonth}
                    icon={<Calendar size={13} color={colors.inkMuted} />}
                    onPress={() => dateSheetRef.current?.present()}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.toggleBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: '#16191D' }}>
                    Also log as received today
                  </Text>
                  <Text variant="caption" color={colors.inkMuted}>
                    Adds an actual income transaction for today
                  </Text>
                </View>
                <Switch value={logNow} onValueChange={setLogNow} />
              </View>
            </>
          ) : null}

          {errorMsg ? (
            <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
              {errorMsg}
            </Text>
          ) : null}

          <Button
            title={frequency === 'one_time' ? 'Log income' : 'Save income source'}
            size="lg"
            fullWidth
            loading={mutation.isPending}
            disabled={mutation.isPending}
            onPress={() => mutation.mutate()}
          />
        </View>
      </Sheet>

      <QuickDateSheet
        sheetRef={dateSheetRef}
        mode="payday"
        value={nextPayDate}
        onSelect={setNextPayDate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
});
