import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { MotiView } from 'moti';
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dashboardApi, profileApi, queryKeys, statementApi } from '@/api';
import { Nemo } from '@/components/nemo';
import { SegmentedControl, showToast, Text } from '@/components/ui';
import {
  AddCashflowSheet,
  CashflowStreamsSection,
  MoneyHeroCard,
  RecentTransactionsPreview,
  StatementsSection,
} from '@/features/money';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function MoneyTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, fonts, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const [segment, setSegment] = useState('all');
  const [sheetMode, setSheetMode] = useState('income');
  const addSheetRef = useRef(null);
  const currentMonth = getCurrentMonthKey();

  const statementsQuery = useQuery({
    queryKey: queryKeys.statements.all,
    queryFn: statementApi.listStatements,
  });

  const financialQuery = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: profileApi.getFinancialProfile,
  });

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard.month(currentMonth),
    queryFn: () => dashboardApi.getDashboard(currentMonth),
  });

  const invalidateMoney = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.statements.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.profile.financial }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
    ]);
  }, [queryClient]);

  const deleteIncomeMut = useMutation({
    mutationFn: (id) => profileApi.deleteIncomeSource(id),
    onSuccess: async () => {
      await invalidateMoney();
      showToast.info('Income source removed');
    },
    onError: (err) => showToast.error('Could not delete', err?.message),
  });

  const deleteRecurringMut = useMutation({
    mutationFn: (id) => profileApi.deleteRecurringItem(id),
    onSuccess: async () => {
      await invalidateMoney();
      showToast.info('Recurring item removed');
    },
    onError: (err) => showToast.error('Could not delete', err?.message),
  });

  const deleteDebtMut = useMutation({
    mutationFn: (id) => profileApi.deleteDebt(id),
    onSuccess: async () => {
      await invalidateMoney();
      showToast.info('Loan removed');
    },
    onError: (err) => showToast.error('Could not delete', err?.message),
  });

  const statements = statementsQuery.data || [];
  const fp = financialQuery.data;
  const dash = dashboardQuery.data;

  const hasActual = Boolean(dash?.hasTransactions);
  const incomeAmt = hasActual
    ? Number(dash?.income?.received?.amount || 0)
    : Number(fp?.computed?.monthlyIncome?.amount || 0);
  const committedAmt =
    Number(fp?.computed?.monthlyCommittedExpenses?.amount || 0) +
    Number(fp?.computed?.monthlyDebtRepayments?.amount || 0);
  const netAmt = hasActual
    ? Number(dash?.availableBalance?.amount || 0)
    : Number(fp?.computed?.monthlyLeftover?.amount || 0);

  const isRefreshing =
    (statementsQuery.isRefetching || financialQuery.isRefetching || dashboardQuery.isRefetching) &&
    !statementsQuery.isPending;

  const handleOpenAdd = useCallback((mode) => {
    setSheetMode(mode);
    addSheetRef.current?.present();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 24,
            paddingHorizontal: spacing.lg,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={invalidateMoney}
            tintColor={colors.brand}
            colors={[colors.brand, '#22272B']}
          />
        }
      >
        <View style={[styles.innerMax, { gap: spacing.base }]}>
          {/* Header */}
          <MotiView
            from={{ opacity: 0, translateY: 8 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 240 }}
            style={styles.headerRow}
          >
            <View style={{ flex: 1 }}>
              <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
                Money
              </Text>
              <Text variant="bodySmall" color={colors.inkMuted} style={{ marginTop: 2 }}>
                Cashflow streams, bank PDFs & recurring bills
              </Text>
            </View>
            <View style={[styles.nemoPill, { backgroundColor: colors.brandSoft, borderColor: colors.border }]}>
              <Nemo expression="saving" size={46} showShadow={false} interactive={false} />
            </View>
          </MotiView>

          {/* Segmented filter bar */}
          <SegmentedControl
            options={[
              { label: 'Overview', value: 'all' },
              { label: 'Statements', value: 'statements' },
              { label: 'Cashflow', value: 'streams' },
            ]}
            value={segment}
            onChange={setSegment}
          />

          {/* Light-black Cashflow Hero */}
          {segment === 'all' ? (
            <MotiView
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 260, delay: 40 }}
            >
              <MoneyHeroCard
                currency={currency}
                netAmount={netAmt}
                incomeAmount={incomeAmt}
                committedAmount={committedAmt}
                statementsCount={statements.length}
                basis={hasActual ? 'actual' : 'estimate'}
                hasActualStatements={hasActual}
                onUploadPress={() => router.push('/statement/upload?from=money')}
                onVoicePress={() => router.push('/(onboarding)/voice')}
              />
            </MotiView>
          ) : null}

          {/* Statements Hub */}
          {segment === 'all' || segment === 'statements' ? (
            <StatementsSection
              currency={currency}
              statements={statements}
              isLoading={statementsQuery.isPending}
              onUploadPress={() => router.push('/statement/upload?from=money')}
              onOpenStatement={(id) => router.push(`/statement/${id}?from=money`)}
            />
          ) : null}

          {/* Income, Subscriptions/Bills & Debts */}
          {segment === 'all' || segment === 'streams' ? (
            <CashflowStreamsSection
              currency={currency}
              incomeSources={fp?.incomeSources || []}
              recurringItems={fp?.recurringItems || []}
              debts={fp?.debts || []}
              onOpenAdd={handleOpenAdd}
              onDeleteIncome={(id) => deleteIncomeMut.mutate(id)}
              onDeleteRecurring={(id) => deleteRecurringMut.mutate(id)}
              onDeleteDebt={(id) => deleteDebtMut.mutate(id)}
            />
          ) : null}

          {/* Verified ledger preview */}
          {segment === 'all' ? (
            <RecentTransactionsPreview
              currency={currency}
              transactions={dash?.recentTransactions || []}
            />
          ) : null}
        </View>
      </ScrollView>

      <AddCashflowSheet sheetRef={addSheetRef} initialMode={sheetMode} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    alignItems: 'center',
  },
  innerMax: {
    width: '100%',
    maxWidth: 540,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  nemoPill: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
