import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { Calendar, CheckCircle2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { invalidateFinanceQueries, normalizeApiError, transactionApi } from '@/api';
import {
  Button,
  CategoryIcon,
  Chip,
  Input,
  Sheet,
  Switch,
  Text,
  showToast,
} from '@/components/ui';
import { AmountKeypad } from '@/features/onboarding/AmountKeypad';
import { QuickDateSheet } from '@/features/onboarding/QuickDateSheet';
import { useTheme } from '@/theme';
import { CATEGORY_META } from '@/utils/categories';
import { triggerHaptic } from '@/utils/haptics';

const EXPENSE_SLUGS = [
  'dining',
  'groceries',
  'transport',
  'shopping',
  'utilities',
  'housing',
  'subscriptions',
  'health',
  'entertainment',
  'travel',
  'education',
  'emi_debt',
  'family_gifts',
  'other_expense',
];

const FREQ_OPTIONS = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Bi-weekly', value: 'biweekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'yearly' },
];

/**
 * Add or Edit Expense bottom sheet with custom numeric keypad, recent-first category grid,
 * quick dates, note, and optional recurring schedule.
 */
export function AddExpenseSheet({
  sheetRef,
  currency = 'INR',
  editingTx = null,
  recentCategorySlugs = [],
  initialType = 'expense',
}) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();
  const dateSheetRef = useRef(null);

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const yesterdayStr = useMemo(() => format(subDays(new Date(), 1), 'yyyy-MM-dd'), []);

  const [amount, setAmount] = useState(0);
  const [categorySlug, setCategorySlug] = useState('dining');
  const [occurredOn, setOccurredOn] = useState(todayStr);
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [repeats, setRepeats] = useState(false);
  const [repeatFrequency, setRepeatFrequency] = useState('monthly');
  const [errorMsg, setErrorMsg] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const isEdit = Boolean(editingTx?.id);

  useEffect(() => {
    if (editingTx) {
      setAmount(Number(editingTx.amount || 0));
      setCategorySlug(editingTx.categorySlug || 'dining');
      setOccurredOn(editingTx.occurredOn || todayStr);
      setDescription(editingTx.description || editingTx.merchant || '');
      setNote(editingTx.note || '');
      setRepeats(false);
      setErrorMsg('');
      setJustSaved(false);
    } else {
      setAmount(0);
      setCategorySlug(recentCategorySlugs[0] || 'dining');
      setOccurredOn(todayStr);
      setDescription('');
      setNote('');
      setRepeats(false);
      setRepeatFrequency('monthly');
      setErrorMsg('');
      setJustSaved(false);
    }
  }, [editingTx, todayStr, recentCategorySlugs]);

  const orderedSlugs = useMemo(() => {
    const recentValid = recentCategorySlugs.filter((s) => EXPENSE_SLUGS.includes(s));
    const rest = EXPENSE_SLUGS.filter((s) => !recentValid.includes(s));
    return [...recentValid, ...rest];
  }, [recentCategorySlugs]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!amount || amount <= 0) {
        throw new Error('Please enter an amount greater than 0.');
      }
      const cleanDesc = description.trim() || CATEGORY_META[categorySlug]?.name || 'Expense';
      const payload = {
        type: editingTx?.type || initialType || 'expense',
        amount,
        categorySlug,
        description: cleanDesc,
        merchant: cleanDesc,
        note: note.trim() || null,
        occurredOn,
        ...(isEdit ? {} : { repeats, repeatFrequency }),
      };
      if (isEdit) {
        return transactionApi.update(editingTx.id, payload);
      }
      return transactionApi.create(payload);
    },
    onSuccess: async (res) => {
      triggerHaptic('success');
      setJustSaved(true);
      await invalidateFinanceQueries(queryClient);

      const alert = res?.alert;
      if (alert && alert.pctUsed >= 75) {
        showToast.info(
          'Logged!',
          `${alert.categoryName} is at ${alert.pctUsed}% of its budget this month.`
        );
      } else {
        showToast.success(
          isEdit ? 'Updated' : 'Logged',
          isEdit
            ? 'Your transaction and dashboard numbers are updated.'
            : repeats
              ? 'Saved and scheduled as a recurring expense.'
              : 'Added to your ledger and dashboard.'
        );
      }

      setTimeout(() => {
        setJustSaved(false);
        sheetRef.current?.dismiss();
      }, 420);
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setErrorMsg(norm?.message || err?.message || 'Could not save expense.');
    },
  });

  return (
    <>
      <Sheet
        ref={sheetRef}
        scrollable
        snapPoints={['90%']}
        title={isEdit ? 'Edit transaction' : 'Add expense'}
        subtitle={
          isEdit
            ? 'Adjust amount, category, date, or notes'
            : 'Tap an amount, pick a category, and save'
        }
      >
        <View style={{ gap: spacing.base }}>
          {justSaved ? (
            <View style={[styles.savedBanner, { backgroundColor: colors.brandSoft }]}>
              <CheckCircle2 size={20} color={colors.success} />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.brandDark }}>
                {isEdit ? 'Transaction updated!' : 'Expense logged!'}
              </Text>
            </View>
          ) : null}

          <AmountKeypad
            value={amount}
            currency={currency}
            quickAdds={[100, 500, 2000]}
            autoFocus={!isEdit}
            onChange={(val) => {
              setAmount(val);
              if (errorMsg) setErrorMsg('');
            }}
          />

          {/* Category grid */}
          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Category
            </Text>
            <View style={styles.catGrid}>
              {orderedSlugs.map((slug) => {
                const meta = CATEGORY_META[slug];
                const selected = categorySlug === slug;
                return (
                  <Pressable
                    key={slug}
                    onPress={() => {
                      triggerHaptic('select');
                      setCategorySlug(slug);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.catCell,
                      {
                        backgroundColor: selected ? '#22272B' : colors.surface,
                        borderColor: selected ? '#22272B' : colors.border,
                      },
                    ]}
                  >
                    <CategoryIcon slug={slug} size={32} />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: fonts.bodySemiBold,
                        fontSize: 10.5,
                        color: selected ? '#FFFFFF' : colors.ink,
                        marginTop: 5,
                        textAlign: 'center',
                      }}
                    >
                      {meta?.name?.split('&')[0]?.trim() || slug}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Date quick chips */}
          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Date
            </Text>
            <View style={styles.chipRow}>
              <Chip
                label="Today"
                selected={occurredOn === todayStr}
                onPress={() => setOccurredOn(todayStr)}
              />
              <Chip
                label="Yesterday"
                selected={occurredOn === yesterdayStr}
                onPress={() => setOccurredOn(yesterdayStr)}
              />
              <Chip
                label={occurredOn !== todayStr && occurredOn !== yesterdayStr ? occurredOn : 'Pick date'}
                selected={occurredOn !== todayStr && occurredOn !== yesterdayStr}
                icon={<Calendar size={13} color={colors.inkMuted} />}
                onPress={() => dateSheetRef.current?.present()}
              />
            </View>
          </View>

          <Input
            label="Description (e.g. Swiggy, Metro, Pharmacy)"
            value={description}
            onChangeText={setDescription}
            placeholder="Where did you spend?"
          />

          <Input
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Add extra context for Nemo AI"
          />

          {!isEdit ? (
            <View
              style={[
                styles.repeatBox,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
              ]}
            >
              <View style={styles.repeatTop}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}>
                    Repeats automatically
                  </Text>
                  <Text variant="caption" color={colors.inkMuted}>
                    Nemo will also track this as a recurring expense
                  </Text>
                </View>
                <Switch value={repeats} onValueChange={setRepeats} />
              </View>

              {repeats ? (
                <View style={[styles.chipRow, { marginTop: 10 }]}>
                  {FREQ_OPTIONS.map((f) => (
                    <Chip
                      key={f.value}
                      label={f.label}
                      selected={repeatFrequency === f.value}
                      onPress={() => setRepeatFrequency(f.value)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {errorMsg ? (
            <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
              {errorMsg}
            </Text>
          ) : null}

          <Button
            title={isEdit ? 'Save changes' : 'Log expense'}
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
        value={occurredOn}
        onSelect={setOccurredOn}
      />
    </>
  );
}

const styles = StyleSheet.create({
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 14,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catCell: {
    width: '31.5%',
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  repeatBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  repeatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
