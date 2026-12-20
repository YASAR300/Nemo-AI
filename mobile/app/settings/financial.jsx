import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CreditCard, FileUp, Mic, Plus, Repeat, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { invalidateFinanceQueries, profileApi, queryKeys } from '@/api';
import {
  Badge,
  Button,
  Card,
  ChoiceChip,
  Divider,
  Header,
  Input,
  ListItem,
  ScreenContainer,
  Sheet,
  SkeletonRow,
  Text,
  showToast,
} from '@/components/ui';
import { ONBOARDING_CHAPTERS } from '@/features/onboarding';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

export default function FinancialSettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const recSheetRef = useRef(null);
  const debtSheetRef = useRef(null);

  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recKind, setRecKind] = useState('subscription');
  const [recFreq, setRecFreq] = useState('monthly');

  const [debtName, setDebtName] = useState('');
  const [debtBalance, setDebtBalance] = useState('');
  const [debtMonthly, setDebtMonthly] = useState('');

  const { data: fp, isLoading } = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: () => profileApi.getFinancialProfile(),
  });

  const addRecMutation = useMutation({
    mutationFn: () =>
      profileApi.createRecurringItem({
        name: recName.trim(),
        amount: Number(recAmount),
        kind: recKind,
        frequency: recFreq,
        source: 'manual',
      }),
    onSuccess: async () => {
      triggerHaptic('success');
      setRecName('');
      setRecAmount('');
      recSheetRef.current?.dismiss();
      await invalidateFinanceQueries(queryClient);
      showToast.success('Recurring item saved');
    },
    onError: (err) => showToast.error('Could not add item', err?.message),
  });

  const delRecMutation = useMutation({
    mutationFn: (id) => profileApi.deleteRecurringItem(id),
    onSuccess: async () => {
      triggerHaptic('tap');
      await invalidateFinanceQueries(queryClient);
      showToast.info('Recurring item removed');
    },
  });

  const addDebtMutation = useMutation({
    mutationFn: () =>
      profileApi.createDebt({
        name: debtName.trim(),
        balance: Number(debtBalance),
        monthlyPayment: Number(debtMonthly),
      }),
    onSuccess: async () => {
      triggerHaptic('success');
      setDebtName('');
      setDebtBalance('');
      setDebtMonthly('');
      debtSheetRef.current?.dismiss();
      await invalidateFinanceQueries(queryClient);
      showToast.success('Debt saved');
    },
    onError: (err) => showToast.error('Could not add debt', err?.message),
  });

  const delDebtMutation = useMutation({
    mutationFn: (id) => profileApi.deleteDebt(id),
    onSuccess: async () => {
      triggerHaptic('tap');
      await invalidateFinanceQueries(queryClient);
      showToast.info('Debt removed');
    },
  });

  const recurringItems = fp?.recurringItems || [];
  const debts = fp?.debts || [];

  return (
    <ScreenContainer
      scroll
      header={<Header title="Financial setup" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 44 }}
    >
      {/* Quick actions */}
      <Card variant="solid" elevation="sm" padding={0}>
        <ListItem
          title="Update with Nemo by voice"
          subtitle="Speak naturally to adjust income, rent, or goals"
          left={<Mic size={19} color={colors.brandDark} />}
          showChevron
          onPress={() => router.push('/(onboarding)/voice')}
        />
        <Divider />
        <ListItem
          title="Upload / re-upload bank statement"
          subtitle="Extract verified transactions from a PDF statement"
          left={<FileUp size={19} color={colors.ink} />}
          showChevron
          onPress={() => router.push('/statement/upload')}
        />
      </Card>

      {/* Edit Onboarding Chapters */}
      <View style={{ gap: 8 }}>
        <Text variant="label" color={colors.inkMuted} style={{ paddingHorizontal: 4 }}>
          Edit onboarding chapters (prefilled)
        </Text>
        <Card variant="solid" elevation="sm" padding={0}>
          {ONBOARDING_CHAPTERS.slice(0, 6).map((ch, idx) => (
            <View key={ch.id}>
              {idx > 0 ? <Divider /> : null}
              <ListItem
                title={ch.title}
                subtitle={ch.subtitle}
                left={<SlidersHorizontal size={17} color={colors.inkMuted} />}
                showChevron
                onPress={() =>
                  router.push({
                    pathname: '/(onboarding)',
                    params: { edit: '1', step: String(idx) },
                  })
                }
              />
            </View>
          ))}
        </Card>
      </View>

      {/* Recurring Bills & Subscriptions */}
      <View style={{ gap: 8 }}>
        <View style={styles.sectionHeader}>
          <View style={styles.rowGap}>
            <Repeat size={15} color={colors.inkMuted} />
            <Text variant="label" color={colors.inkMuted}>
              Recurring bills & subscriptions ({recurringItems.length})
            </Text>
          </View>
          <Pressable onPress={() => recSheetRef.current?.present()} style={styles.addBtn}>
            <Plus size={14} color={colors.brandDark} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.brandDark }}>
              Add
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
          <SkeletonRow />
        ) : recurringItems.length === 0 ? (
          <Card variant="solid" elevation="sm" padding={14}>
            <Text variant="caption" color={colors.inkMuted}>
              No recurring bills or subscriptions tracked yet.
            </Text>
          </Card>
        ) : (
          <Card variant="solid" elevation="sm" padding={0}>
            {recurringItems.map((item, idx) => (
              <View key={item.id}>
                {idx > 0 ? <Divider /> : null}
                <ListItem
                  title={item.name}
                  subtitle={`${formatCurrency(item.amount, { currency })} · ${item.frequency}`}
                  right={
                    <View style={styles.rowGap}>
                      <Badge label={item.kind || 'bill'} tone="neutral" />
                      <Pressable
                        onPress={() => delRecMutation.mutate(item.id)}
                        hitSlop={8}
                        accessibilityLabel={`Remove ${item.name}`}
                      >
                        <Trash2 size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  }
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      {/* Debts & EMIs */}
      <View style={{ gap: 8 }}>
        <View style={styles.sectionHeader}>
          <View style={styles.rowGap}>
            <CreditCard size={15} color={colors.inkMuted} />
            <Text variant="label" color={colors.inkMuted}>
              Loans & EMIs ({debts.length})
            </Text>
          </View>
          <Pressable onPress={() => debtSheetRef.current?.present()} style={styles.addBtn}>
            <Plus size={14} color={colors.brandDark} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.brandDark }}>
              Add
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
          <SkeletonRow />
        ) : debts.length === 0 ? (
          <Card variant="solid" elevation="sm" padding={14}>
            <Text variant="caption" color={colors.inkMuted}>
              No active loans or EMIs listed.
            </Text>
          </Card>
        ) : (
          <Card variant="solid" elevation="sm" padding={0}>
            {debts.map((debt, idx) => (
              <View key={debt.id}>
                {idx > 0 ? <Divider /> : null}
                <ListItem
                  title={debt.name}
                  subtitle={`EMI ${formatCurrency(debt.monthlyPayment, { currency })}/mo · Balance ${formatCurrency(debt.balance, { currency })}`}
                  right={
                    <Pressable
                      onPress={() => delDebtMutation.mutate(debt.id)}
                      hitSlop={8}
                      accessibilityLabel={`Remove ${debt.name}`}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </Pressable>
                  }
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      {/* Add Recurring Sheet */}
      <Sheet ref={recSheetRef} snapPoints={['58%']} title="Add recurring bill or subscription">
        <View style={{ gap: 12 }}>
          <Input label="Name" value={recName} onChangeText={setRecName} placeholder="e.g. Netflix, Rent, WiFi" />
          <Input label="Amount" value={recAmount} onChangeText={setRecAmount} keyboardType="numeric" />
          <View style={styles.chipRow}>
            {['subscription', 'rent', 'bill', 'insurance'].map((k) => (
              <ChoiceChip key={k} label={k} selected={recKind === k} onPress={() => setRecKind(k)} />
            ))}
          </View>
          <View style={styles.chipRow}>
            {['weekly', 'monthly', 'yearly'].map((f) => (
              <ChoiceChip key={f} label={f} selected={recFreq === f} onPress={() => setRecFreq(f)} />
            ))}
          </View>
          <Button
            title="Save recurring item"
            size="lg"
            fullWidth
            loading={addRecMutation.isPending}
            disabled={!recName.trim() || !(Number(recAmount) > 0)}
            onPress={() => addRecMutation.mutate()}
          />
        </View>
      </Sheet>

      {/* Add Debt Sheet */}
      <Sheet ref={debtSheetRef} snapPoints={['54%']} title="Add loan or EMI">
        <View style={{ gap: 12 }}>
          <Input label="Loan / card name" value={debtName} onChangeText={setDebtName} placeholder="e.g. Car Loan" />
          <Input label="Outstanding balance" value={debtBalance} onChangeText={setDebtBalance} keyboardType="numeric" />
          <Input label="Monthly payment (EMI)" value={debtMonthly} onChangeText={setDebtMonthly} keyboardType="numeric" />
          <Button
            title="Save loan / EMI"
            size="lg"
            fullWidth
            loading={addDebtMutation.isPending}
            disabled={!debtName.trim() || !(Number(debtMonthly) > 0)}
            onPress={() => addDebtMutation.mutate()}
          />
        </View>
      </Sheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
