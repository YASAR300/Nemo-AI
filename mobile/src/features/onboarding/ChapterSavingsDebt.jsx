import { Plus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { profileApi } from '@/api';
import {
  AmountInput,
  Button,
  Chip,
  ChoiceChip,
  Input,
  Sheet,
  Switch,
  Text,
  showToast,
} from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { COMMITMENT_PRESETS } from './constants';
import { SwipeableItemRow } from './SwipeableItemRow';

/**
 * Chapter 4: Current Savings, Debt toggle + debts CRUD, and other regular commitments (recurring_items).
 */
export function ChapterSavingsDebt({ onNext, returnToReview, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const currentSavings = useOnboardingStore((s) => s.currentSavings);
  const hasDebt = useOnboardingStore((s) => s.hasDebt);
  const debts = useOnboardingStore((s) => s.debts);
  const commitments = useOnboardingStore((s) => s.commitments);
  const setSavingsAndDebtFlag = useOnboardingStore((s) => s.setSavingsAndDebtFlag);
  const addDebtItem = useOnboardingStore((s) => s.addDebtItem);
  const removeDebtItem = useOnboardingStore((s) => s.removeDebtItem);
  const addCommitmentItem = useOnboardingStore((s) => s.addCommitmentItem);
  const removeCommitmentItem = useOnboardingStore((s) => s.removeCommitmentItem);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);

  const debtSheetRef = useRef(null);
  const commitSheetRef = useRef(null);

  const [savingsText, setSavingsText] = useState(
    currentSavings > 0 ? String(Math.round(currentSavings)) : ''
  );
  const [submitting, setSubmitting] = useState(false);

  // Debt sheet fields
  const [debtName, setDebtName] = useState('');
  const [debtBalance, setDebtBalance] = useState('');
  const [debtMonthly, setDebtMonthly] = useState('');
  const [debtRate, setDebtRate] = useState('');
  const [savingDebt, setSavingDebt] = useState(false);

  // Commitment sheet fields
  const [commitName, setCommitName] = useState('');
  const [commitKind, setCommitKind] = useState('insurance');
  const [commitAmt, setCommitAmt] = useState('');
  const [savingCommit, setSavingCommit] = useState(false);

  const handleSavingsChange = (txt) => {
    setSavingsText(txt);
    const num = txt ? Number(txt) || 0 : 0;
    setSavingsAndDebtFlag({ currentSavings: num });
  };

  const handleQuickSavings = (delta) => {
    triggerHaptic('select');
    const next = Math.round(Number(savingsText || 0) + delta);
    setSavingsText(String(next));
    setSavingsAndDebtFlag({ currentSavings: next });
  };

  const handleAddDebt = async () => {
    if (!debtName.trim() || Number(debtBalance || 0) <= 0) {
      showToast.error('Missing debt info', 'Enter a loan/card name and outstanding balance.');
      return;
    }
    setSavingDebt(true);
    try {
      await addDebtItem({
        name: debtName.trim(),
        balance: Number(debtBalance),
        monthlyPayment: Number(debtMonthly || 0),
        interestRate: debtRate.trim() ? Number(debtRate) : null,
      });
      triggerHaptic('success');
      setDebtName('');
      setDebtBalance('');
      setDebtMonthly('');
      setDebtRate('');
      debtSheetRef.current?.dismiss();
    } catch (err) {
      showToast.error('Could not add debt', err?.message || 'Try again.');
    } finally {
      setSavingDebt(false);
    }
  };

  const handleAddCommitment = async () => {
    if (!commitName.trim() || Number(commitAmt || 0) <= 0) {
      showToast.error('Missing details', 'Enter commitment name and monthly amount.');
      return;
    }
    setSavingCommit(true);
    try {
      await addCommitmentItem({
        name: commitName.trim(),
        kind: commitKind,
        amount: Number(commitAmt),
        frequency: 'monthly',
      });
      triggerHaptic('success');
      setCommitName('');
      setCommitAmt('');
      commitSheetRef.current?.dismiss();
    } catch (err) {
      showToast.error('Could not save commitment', err?.message || 'Try again.');
    } finally {
      setSavingCommit(false);
    }
  };

  const handleContinue = async () => {
    setSubmitting(true);
    try {
      const savingsNum = Math.max(0, Number(savingsText || 0));
      await profileApi.updateProfile({ currentSavings: savingsNum });
      scheduleDraftSync({ savingsDone: true, hasDebt: Boolean(hasDebt) }, returnToReview ? 7 : 4);
      onNext?.();
    } catch (err) {
      showToast.error('Could not save savings', err?.message || 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <AmountInput
          label="Current savings & emergency cash (optional)"
          value={savingsText}
          currency={currency}
          onChangeText={handleSavingsChange}
        />
        <View style={styles.chipsWrap}>
          {[10000, 50000, 100000].map((amt) => (
            <Chip
              key={amt}
              label={`+${formatCurrency(amt, { currency, compact: true })}`}
              tone="brand"
              onPress={() => handleQuickSavings(amt)}
            />
          ))}
        </View>
      </View>

      <View
        style={[
          styles.toggleCard,
          {
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.toggleText}>
          <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
            Do you have any loans or EMIs?
          </Text>
          <Text variant="caption" muted>
            Education loan, car EMI, or credit card balance
          </Text>
        </View>
        <Switch
          value={Boolean(hasDebt)}
          onValueChange={(next) => {
            triggerHaptic('select');
            setSavingsAndDebtFlag({ hasDebt: next });
            if (next && debts.length === 0) {
              debtSheetRef.current?.present();
            }
          }}
        />
      </View>

      {hasDebt ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text variant="label" muted>
              Your debts & EMIs
            </Text>
            <Button
              title="Add debt"
              variant="secondary"
              size="sm"
              leftIcon={<Plus size={14} color={colors.ink} />}
              onPress={() => debtSheetRef.current?.present()}
            />
          </View>
          {debts.length > 0 ? (
            <View style={styles.listGap}>
              {debts.map((debt) => (
                <SwipeableItemRow
                  key={debt.id}
                  title={debt.name}
                  subtitle={`Balance ${formatCurrency(debt.balance, { currency })}${debt.interestRate ? ` • ${debt.interestRate}%` : ''}`}
                  rightText={`${formatCurrency(debt.monthlyPayment, { currency })}/mo`}
                  onDelete={() => removeDebtItem(debt.id)}
                />
              ))}
            </View>
          ) : (
            <Text variant="caption" muted>
              Tap “Add debt” to track monthly EMIs in your paycheck plan.
            </Text>
          )}
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="label" muted>
            Regular commitments (Insurance, Family, SIP)
          </Text>
          <Button
            title="Add"
            variant="secondary"
            size="sm"
            leftIcon={<Plus size={14} color={colors.ink} />}
            onPress={() => {
              setCommitName('');
              setCommitAmt('');
              setCommitKind('insurance');
              commitSheetRef.current?.present();
            }}
          />
        </View>

        <View style={styles.chipsWrap}>
          {COMMITMENT_PRESETS.map((preset) => (
            <ChoiceChip
              key={preset.name}
              label={`+ ${preset.name}`}
              selected={commitments.some((c) => c.name === preset.name)}
              onPress={() => {
                triggerHaptic('select');
                setCommitName(preset.name);
                setCommitKind(preset.kind);
                setCommitAmt(String(preset.defaultAmount));
                commitSheetRef.current?.present();
              }}
            />
          ))}
        </View>

        {commitments.length > 0 ? (
          <View style={styles.listGap}>
            {commitments.map((item) => (
              <SwipeableItemRow
                key={item.id}
                title={item.name}
                subtitle={item.kind.toUpperCase()}
                rightText={`${formatCurrency(item.amount, { currency })}/mo`}
                onDelete={() => removeCommitmentItem(item.id)}
              />
            ))}
          </View>
        ) : null}
      </View>

      <Button
        title={returnToReview ? 'Save & Back to Review' : 'Continue'}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={handleContinue}
      />

      <Sheet
        ref={debtSheetRef}
        title="Add loan or credit card"
        subtitle="Nemo factors your EMI into your monthly safe-to-spend"
        snapPoints={['72%']}
      >
        <View style={{ gap: 12 }}>
          <Input
            label="Loan / Card name"
            value={debtName}
            onChangeText={setDebtName}
            placeholder="e.g. Scooter EMI or Education Loan"
          />
          <AmountInput
            label="Outstanding amount"
            value={debtBalance}
            currency={currency}
            onChangeText={setDebtBalance}
          />
          <AmountInput
            label="Monthly repayment (EMI)"
            value={debtMonthly}
            currency={currency}
            onChangeText={setDebtMonthly}
          />
          <Input
            label="Interest rate % (optional)"
            value={debtRate}
            onChangeText={setDebtRate}
            keyboardType="numeric"
            placeholder="e.g. 9.5"
          />
          <Button title="Save Debt" size="lg" fullWidth loading={savingDebt} onPress={handleAddDebt} />
        </View>
      </Sheet>

      <Sheet
        ref={commitSheetRef}
        title="Add regular commitment"
        subtitle="Insurance, family support, SIP, or fixed monthly transfers"
        snapPoints={['58%']}
      >
        <View style={{ gap: 12 }}>
          <Input
            label="Commitment name"
            value={commitName}
            onChangeText={setCommitName}
            placeholder="e.g. Term Life Insurance"
          />
          <View style={styles.chipsWrap}>
            {[
              { label: 'Insurance', value: 'insurance' },
              { label: 'Other / SIP / Family', value: 'other' },
              { label: 'Bill', value: 'bill' },
            ].map((k) => (
              <ChoiceChip
                key={k.value}
                label={k.label}
                selected={commitKind === k.value}
                onPress={() => setCommitKind(k.value)}
              />
            ))}
          </View>
          <AmountInput
            label="Monthly amount"
            value={commitAmt}
            currency={currency}
            onChangeText={setCommitAmt}
          />
          <Button
            title="Save Commitment"
            size="lg"
            fullWidth
            loading={savingCommit}
            onPress={handleAddCommitment}
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    gap: 10,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  listGap: {
    gap: 8,
  },
});
