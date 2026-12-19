import { Calendar, Plus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AmountInput,
  Button,
  ChoiceChip,
  Input,
  SegmentedControl,
  Sheet,
  Text,
  showToast,
} from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { AmountKeypad } from './AmountKeypad';
import { INCOME_TYPES, PAY_FREQUENCIES } from './constants';
import { QuickDateSheet } from './QuickDateSheet';
import { SwipeableItemRow } from './SwipeableItemRow';

/**
 * Chapter 2: Income — Monthly/Annual live converter, custom numeric keypad,
 * primary type, frequency, next payday date, and swipe-to-delete extra income sources.
 */
export function ChapterIncome({ onNext, returnToReview, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const incomeMode = useOnboardingStore((s) => s.incomeMode);
  const primaryIncome = useOnboardingStore((s) => s.primaryIncome);
  const extraIncomes = useOnboardingStore((s) => s.extraIncomes);
  const setIncomeMode = useOnboardingStore((s) => s.setIncomeMode);
  const setPrimaryIncomeLocal = useOnboardingStore((s) => s.setPrimaryIncomeLocal);
  const syncPrimaryIncomeToServer = useOnboardingStore((s) => s.syncPrimaryIncomeToServer);
  const addExtraIncome = useOnboardingStore((s) => s.addExtraIncome);
  const removeExtraIncome = useOnboardingStore((s) => s.removeExtraIncome);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);

  const dateSheetRef = useRef(null);
  const extraSheetRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraAmt, setExtraAmt] = useState('');
  const [extraFreq, setExtraFreq] = useState('monthly');
  const [addingExtra, setAddingExtra] = useState(false);

  const monthlyVal = Number(primaryIncome?.amount || 0);
  const displayedVal = incomeMode === 'annual' ? Math.round(monthlyVal * 12) : monthlyVal;

  const handleKeypadChange = (nextTyped) => {
    const nextMonthly =
      incomeMode === 'annual' ? Math.round(Number(nextTyped || 0) / 12) : Number(nextTyped || 0);
    setPrimaryIncomeLocal({ amount: nextMonthly });
    scheduleDraftSync({
      primaryIncome: { ...primaryIncome, amount: nextMonthly },
    });
  };

  const handleModeSwitch = (nextMode) => {
    triggerHaptic('select');
    setIncomeMode(nextMode);
  };

  const handleContinue = async () => {
    setSubmitting(true);
    try {
      if (monthlyVal > 0) {
        await syncPrimaryIncomeToServer();
      }
      scheduleDraftSync(
        { incomeDone: true, primaryIncome: useOnboardingStore.getState().primaryIncome },
        returnToReview ? 7 : 2
      );
      onNext?.();
    } catch (err) {
      showToast.error('Could not save income', err?.message || 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateExtra = async () => {
    const trimmed = extraName.trim();
    const num = Number(extraAmt || 0);
    if (!trimmed || num <= 0) {
      showToast.error('Missing details', 'Add a source name and positive amount.');
      return;
    }
    setAddingExtra(true);
    try {
      await addExtraIncome({ name: trimmed, amount: num, frequency: extraFreq, type: 'other' });
      triggerHaptic('success');
      setExtraName('');
      setExtraAmt('');
      setExtraFreq('monthly');
      extraSheetRef.current?.dismiss();
    } catch (err) {
      showToast.error('Could not add income', err?.message || 'Try again.');
    } finally {
      setAddingExtra(false);
    }
  };

  const altLine =
    incomeMode === 'annual'
      ? `≈ ${formatCurrency(monthlyVal, { currency })} per month`
      : `≈ ${formatCurrency(monthlyVal * 12, { currency })} per year`;

  return (
    <View style={styles.container}>
      <SegmentedControl
        value={incomeMode}
        onChange={handleModeSwitch}
        options={[
          { label: 'Monthly', value: 'monthly' },
          { label: 'Annual', value: 'annual' },
        ]}
      />

      <AmountKeypad
        value={displayedVal}
        currency={currency}
        subtitle={monthlyVal > 0 ? altLine : 'Tap numbers below to enter take-home pay'}
        onChange={handleKeypadChange}
        quickAdds={incomeMode === 'annual' ? [100000, 300000] : [5000, 10000]}
      />

      <View style={styles.section}>
        <Text variant="label" muted>
          Primary source type
        </Text>
        <View style={styles.chipsWrap}>
          {INCOME_TYPES.map((item) => (
            <ChoiceChip
              key={item.value}
              label={item.label}
              selected={primaryIncome.type === item.value}
              onPress={() => {
                triggerHaptic('select');
                setPrimaryIncomeLocal({ type: item.value });
              }}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="label" muted>
          Pay frequency
        </Text>
        <View style={styles.chipsWrap}>
          {PAY_FREQUENCIES.map((freq) => (
            <ChoiceChip
              key={freq.value}
              label={freq.label}
              selected={primaryIncome.frequency === freq.value}
              onPress={() => {
                triggerHaptic('select');
                setPrimaryIncomeLocal({ frequency: freq.value });
              }}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="label" muted>
          Next payday date (optional)
        </Text>
        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            dateSheetRef.current?.present();
          }}
          accessibilityRole="button"
          accessibilityLabel="Select next payday date"
          style={[
            styles.dateRow,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.dateLeft}>
            <Calendar size={17} color={colors.brandDark} />
            <Text variant="bodySmall" style={{ fontFamily: fonts.bodySemiBold }}>
              {primaryIncome.nextPayDate || 'Choose next payday date'}
            </Text>
          </View>
          <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
            Change
          </Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <View style={styles.extraHeader}>
          <Text variant="label" muted>
            Other income sources
          </Text>
          <Button
            title="Add source"
            variant="secondary"
            size="sm"
            leftIcon={<Plus size={14} color={colors.ink} />}
            onPress={() => extraSheetRef.current?.present()}
            accessibilityLabel="Add another income source"
          />
        </View>

        {extraIncomes.length > 0 ? (
          <View style={styles.listGap}>
            {extraIncomes.map((item) => (
              <SwipeableItemRow
                key={item.id}
                title={item.name}
                subtitle={`Billed ${item.frequency}`}
                rightText={formatCurrency(item.amount, { currency })}
                onDelete={() => removeExtraIncome(item.id)}
              />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.footerActions}>
        <Button
          title={returnToReview ? 'Save & Back to Review' : monthlyVal > 0 ? 'Continue' : 'Skip for now'}
          variant={monthlyVal > 0 || returnToReview ? 'primary' : 'secondary'}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={handleContinue}
          accessibilityLabel="Save income and continue"
        />
      </View>

      <QuickDateSheet
        sheetRef={dateSheetRef}
        mode="payday"
        value={primaryIncome.nextPayDate}
        onSelect={(dateStr) => {
          setPrimaryIncomeLocal({ nextPayDate: dateStr });
          scheduleDraftSync({
            primaryIncome: { ...primaryIncome, nextPayDate: dateStr },
          });
        }}
      />

      <Sheet
        ref={extraSheetRef}
        title="Add another income source"
        subtitle="Side gigs, dividends, rent, or allowance"
        snapPoints={['62%']}
      >
        <View style={{ gap: 12 }}>
          <Input
            label="Source name"
            value={extraName}
            onChangeText={setExtraName}
            placeholder="e.g. Weekend Design Retainer"
          />
          <AmountInput
            label="Amount"
            value={extraAmt}
            currency={currency}
            onChangeText={setExtraAmt}
          />
          <View style={styles.chipsWrap}>
            {PAY_FREQUENCIES.map((freq) => (
              <ChoiceChip
                key={freq.value}
                label={freq.label}
                selected={extraFreq === freq.value}
                onPress={() => setExtraFreq(freq.value)}
              />
            ))}
          </View>
          <Button
            title="Save Income Source"
            size="lg"
            fullWidth
            loading={addingExtra}
            onPress={handleCreateExtra}
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  section: {
    gap: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  extraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listGap: {
    gap: 8,
  },
  footerActions: {
    marginTop: 4,
  },
});
