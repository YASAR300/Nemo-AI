import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileUp, Plus, Search, Sparkles, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  invalidateFinanceQueries,
  profileApi,
  queryKeys,
  statementApi,
  transactionApi,
} from '@/api';
import { NemoEmptyState } from '@/components/nemo';
import {
  Badge,
  Button,
  Chip,
  SegmentedControl,
  SkeletonRow,
  Text,
  showToast,
} from '@/components/ui';
import {
  AddExpenseSheet,
  AddIncomeSheet,
  CustomRangeSheet,
  ExpectedIncomeCard,
  StatementsSection,
  TransactionActionSheet,
  TransactionRowItem,
  TransactionSummaryHeader,
} from '@/features/money';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { CATEGORY_META } from '@/utils/categories';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const EXPENSE_FILTER_SLUGS = [
  'dining',
  'groceries',
  'transport',
  'shopping',
  'utilities',
  'housing',
  'subscriptions',
  'health',
  'entertainment',
];

const INCOME_FILTER_SLUGS = ['salary', 'freelance', 'business', 'investments', 'refunds', 'other_income'];

const PERIOD_OPTIONS = [
  { label: 'This week', value: 'week' },
  { label: 'This month', value: 'month' },
  { label: 'Last 3 months', value: '3m' },
  { label: 'Custom', value: 'custom' },
];

function computePeriodBounds(period, customFrom, customTo) {
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  if (period === 'custom' && customFrom && customTo) {
    return { dateFrom: customFrom, dateTo: customTo };
  }
  if (period === 'week') {
    return { dateFrom: format(subDays(now, 6), 'yyyy-MM-dd'), dateTo: todayStr };
  }
  if (period === '3m') {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    return { dateFrom: format(start, 'yyyy-MM-dd'), dateTo: todayStr };
  }
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { dateFrom: format(startMonth, 'yyyy-MM-dd'), dateTo: format(endMonth, 'yyyy-MM-dd') };
}

function formatDayHeading(dateStr, todayStr, yesterdayStr) {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === yesterdayStr) return 'Yesterday';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function MoneyTabScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, fonts, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const expenseSheetRef = useRef(null);
  const incomeSheetRef = useRef(null);
  const rangeSheetRef = useRef(null);
  const actionSheetRef = useRef(null);

  const [tabType, setTabType] = useState('expense');
  const [period, setPeriod] = useState('month');
  const [customRange, setCustomRange] = useState(() => computePeriodBounds('month'));
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [editingTx, setEditingTx] = useState(null);
  const [actionTx, setActionTx] = useState(null);
  const [undoTx, setUndoTx] = useState(null);
  const [showStatementsDrawer, setShowStatementsDrawer] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchText.trim()), 260);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    if (params.action === 'add_expense') {
      setTabType('expense');
      setEditingTx(null);
      setTimeout(() => expenseSheetRef.current?.present(), 180);
    } else if (params.action === 'add_income') {
      setTabType('income');
      setTimeout(() => incomeSheetRef.current?.present(), 180);
    }
  }, [params.action]);

  const dateBounds = useMemo(
    () => computePeriodBounds(period, customRange.dateFrom, customRange.dateTo),
    [period, customRange.dateFrom, customRange.dateTo]
  );

  const listFilters = useMemo(
    () => ({
      type: tabType,
      dateFrom: dateBounds.dateFrom,
      dateTo: dateBounds.dateTo,
      categorySlug: categorySlug || undefined,
      search: debouncedSearch || undefined,
      limit: 25,
    }),
    [tabType, dateBounds.dateFrom, dateBounds.dateTo, categorySlug, debouncedSearch]
  );

  const txInfiniteQuery = useInfiniteQuery({
    queryKey: queryKeys.transactions.list(listFilters),
    queryFn: ({ pageParam }) =>
      transactionApi.list({
        ...listFilters,
        cursor: pageParam || undefined,
      }),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage?.nextCursor || undefined,
  });

  const summaryQuery = useQuery({
    queryKey: queryKeys.transactions.summary({
      range: period,
      dateFrom: dateBounds.dateFrom,
      dateTo: dateBounds.dateTo,
      type: tabType,
    }),
    queryFn: () =>
      transactionApi.summary({
        range: period,
        dateFrom: dateBounds.dateFrom,
        dateTo: dateBounds.dateTo,
        type: tabType,
      }),
  });

  const financialQuery = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: profileApi.getFinancialProfile,
  });

  const statementsQuery = useQuery({
    queryKey: queryKeys.statements.all,
    queryFn: statementApi.listStatements,
  });

  const transactions = useMemo(
    () => txInfiniteQuery.data?.pages?.flatMap((p) => p.items || []) || [],
    [txInfiniteQuery.data]
  );

  const recentCategorySlugs = useMemo(() => {
    const seen = [];
    for (const tx of transactions) {
      if (tx.categorySlug && !seen.includes(tx.categorySlug)) {
        seen.push(tx.categorySlug);
      }
      if (seen.length >= 6) break;
    }
    return seen;
  }, [transactions]);

  const deleteMutation = useMutation({
    mutationFn: (tx) => transactionApi.remove(tx.id),
    onMutate: async (tx) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.transactions.all });
      const prevList = queryClient.getQueryData(queryKeys.transactions.list(listFilters));
      queryClient.setQueryData(queryKeys.transactions.list(listFilters), (old) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((p) => ({
            ...p,
            items: (p.items || []).filter((row) => row.id !== tx.id),
          })),
        };
      });
      setUndoTx(tx);
      return { prevList };
    },
    onError: (err, _tx, ctx) => {
      if (ctx?.prevList) {
        queryClient.setQueryData(queryKeys.transactions.list(listFilters), ctx.prevList);
      }
      setUndoTx(null);
      showToast.error('Could not delete transaction', err?.message);
    },
    onSettled: async () => {
      await invalidateFinanceQueries(queryClient);
    },
  });

  const undoMutation = useMutation({
    mutationFn: (tx) =>
      transactionApi.create({
        type: tx.type,
        amount: tx.amount,
        categorySlug: tx.categorySlug,
        description: tx.description,
        merchant: tx.merchant,
        note: tx.note || null,
        occurredOn: tx.occurredOn,
      }),
    onSuccess: async () => {
      triggerHaptic('success');
      setUndoTx(null);
      await invalidateFinanceQueries(queryClient);
      showToast.success('Restored', 'Transaction put back into your ledger.');
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (tx) =>
      transactionApi.create({
        type: tx.type,
        amount: tx.amount,
        categorySlug: tx.categorySlug,
        description: tx.description,
        merchant: tx.merchant,
        note: tx.note || null,
        occurredOn: format(new Date(), 'yyyy-MM-dd'),
      }),
    onSuccess: async () => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success('Duplicated for today');
    },
  });

  useEffect(() => {
    if (!undoTx) return undefined;
    const t = setTimeout(() => setUndoTx(null), 5500);
    return () => clearTimeout(t);
  }, [undoTx]);

  // Build FlashList items with sticky day headers
  const { listItems, stickyIndices } = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const yesterdayStr = format(subDays(new Date(), 1), 'yyyy-MM-dd');
    const groups = new Map();

    for (const tx of transactions) {
      const dayKey = tx.occurredOn || todayStr;
      if (!groups.has(dayKey)) groups.set(dayKey, []);
      groups.get(dayKey).push(tx);
    }

    const flat = [];
    const sticky = [];
    for (const [dayKey, rows] of groups.entries()) {
      const dayTotal = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
      sticky.push(flat.length);
      flat.push({
        id: `hdr-${dayKey}`,
        kind: 'header',
        dayKey,
        title: formatDayHeading(dayKey, todayStr, yesterdayStr),
        total: dayTotal,
      });
      for (const r of rows) {
        flat.push({ id: r.id, kind: 'tx', data: r });
      }
    }
    return { listItems: flat, stickyIndices: sticky };
  }, [transactions]);

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      txInfiniteQuery.refetch(),
      summaryQuery.refetch(),
      financialQuery.refetch(),
      statementsQuery.refetch(),
    ]);
  }, [txInfiniteQuery, summaryQuery, financialQuery, statementsQuery]);

  const handleOpenAdd = useCallback(() => {
    triggerHaptic('tap');
    if (tabType === 'income') {
      incomeSheetRef.current?.present();
    } else {
      setEditingTx(null);
      expenseSheetRef.current?.present();
    }
  }, [tabType]);

  const filterSlugs = tabType === 'income' ? INCOME_FILTER_SLUGS : EXPENSE_FILTER_SLUGS;
  const statements = statementsQuery.data || [];
  const summaryTotal =
    tabType === 'income'
      ? summaryQuery.data?.totalIncome || 0
      : summaryQuery.data?.totalExpense || 0;

  const listHeader = (
    <View style={{ gap: spacing.md, paddingBottom: 8 }}>
      {/* Top title + statements & upload actions */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
            Money
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            Every expense, income & bank PDF in sync
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              setShowStatementsDrawer((v) => !v);
            }}
            style={[
              styles.headerChipBtn,
              {
                backgroundColor: showStatementsDrawer ? '#22272B' : colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Sparkles size={13} color={showStatementsDrawer ? '#FFFFFF' : '#22272B'} />
            <Text
              style={{
                fontFamily: fonts.bodySemiBold,
                fontSize: 12,
                color: showStatementsDrawer ? '#FFFFFF' : '#16191D',
              }}
            >
              PDFs ({statements.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              router.push('/statement/upload?from=money');
            }}
            style={styles.uploadBtn}
          >
            <FileUp size={14} color="#FFFFFF" />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: '#FFFFFF' }}>
              Import
            </Text>
          </Pressable>
        </View>
      </View>

      {showStatementsDrawer ? (
        <StatementsSection
          currency={currency}
          statements={statements}
          isLoading={statementsQuery.isPending}
          onUploadPress={() => router.push('/statement/upload?from=money')}
          onOpenStatement={(id) => router.push(`/statement/${id}?from=money`)}
        />
      ) : null}

      {/* Expenses | Income segmented switcher */}
      <SegmentedControl
        options={[
          { label: 'Expenses', value: 'expense' },
          { label: 'Income', value: 'income' },
        ]}
        value={tabType}
        onChange={(v) => {
          setTabType(v);
          setCategorySlug('');
        }}
      />

      {/* Period chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {PERIOD_OPTIONS.map((p) => (
          <Chip
            key={p.value}
            label={p.label}
            selected={period === p.value}
            onPress={() => {
              if (p.value === 'custom') {
                setPeriod('custom');
                rangeSheetRef.current?.present();
              } else {
                setPeriod(p.value);
              }
            }}
          />
        ))}
      </ScrollView>

      {/* Search bar */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Search size={16} color={colors.inkMuted} />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder={`Search ${tabType === 'income' ? 'paychecks, clients' : 'merchants, notes, categories'}...`}
          placeholderTextColor={colors.inkMuted}
          style={[styles.searchInput, { fontFamily: fonts.bodyRegular, color: colors.ink }]}
        />
        {searchText ? (
          <Pressable onPress={() => setSearchText('')} hitSlop={8}>
            <X size={16} color={colors.inkMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Category filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        <Chip label="All categories" selected={!categorySlug} onPress={() => setCategorySlug('')} />
        {filterSlugs.map((slug) => (
          <Chip
            key={slug}
            label={CATEGORY_META[slug]?.name?.split('&')[0]?.trim() || slug}
            selected={categorySlug === slug}
            onPress={() => setCategorySlug(categorySlug === slug ? '' : slug)}
          />
        ))}
      </ScrollView>

      {/* Summary card */}
      <TransactionSummaryHeader
        currency={currency}
        type={tabType}
        totalAmount={summaryTotal}
        count={transactions.length}
        byCategory={summaryQuery.data?.byCategory || []}
        dateFrom={dateBounds.dateFrom}
        dateTo={dateBounds.dateTo}
      />

      {/* Expected income sources + Mark received on Income tab */}
      {tabType === 'income' ? (
        <ExpectedIncomeCard
          currency={currency}
          incomeSources={financialQuery.data?.incomeSources || []}
        />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlashList
        data={listItems}
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.kind}
        estimatedItemSize={72}
        stickyHeaderIndices={stickyIndices}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 12) + 8,
          paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 86,
          paddingHorizontal: spacing.lg,
        }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        onEndReached={() => {
          if (txInfiniteQuery.hasNextPage && !txInfiniteQuery.isFetchingNextPage) {
            txInfiniteQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={txInfiniteQuery.isRefetching && !txInfiniteQuery.isPending}
            onRefresh={handleRefresh}
            tintColor={colors.brand}
            colors={[colors.brand, '#22272B']}
          />
        }
        ListEmptyComponent={
          txInfiniteQuery.isPending ? (
            <View style={{ gap: 10, marginTop: 8 }}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : (
            <View style={{ marginTop: 8 }}>
              <NemoEmptyState
                expression="saving"
                title={tabType === 'income' ? 'No income logged here yet' : 'No expenses in this view'}
                description={
                  tabType === 'income'
                    ? 'Tap + to add a paycheck or mark an expected income source received.'
                    : 'Tap + to log an expense or import a bank statement PDF.'
                }
                actionLabel={tabType === 'income' ? 'Add income' : 'Log expense'}
                onAction={handleOpenAdd}
              />
            </View>
          )
        }
        ListFooterComponent={
          txInfiniteQuery.isFetchingNextPage ? (
            <View style={{ paddingVertical: 14 }}>
              <SkeletonRow />
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <View style={[styles.dayHeader, { backgroundColor: colors.background }]}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.inkMuted }}>
                  {item.title}
                </Text>
                <Text
                  style={{
                    fontFamily: fonts.bodySemiBold,
                    fontSize: 12.5,
                    color: tabType === 'income' ? colors.success : '#16191D',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {tabType === 'income' ? '+' : '-'}
                  {formatCurrency(item.total, { currency })}
                </Text>
              </View>
            );
          }

          return (
            <TransactionRowItem
              item={item.data}
              currency={currency}
              onEdit={(tx) => {
                setEditingTx(tx);
                expenseSheetRef.current?.present();
              }}
              onDelete={(tx) => deleteMutation.mutate(tx)}
              onLongPress={(tx) => {
                setActionTx(tx);
                actionSheetRef.current?.present();
              }}
            />
          );
        }}
      />

      {/* Undo snackbar when swiped-deleted */}
      {undoTx ? (
        <View
          style={[
            styles.undoBanner,
            { bottom: FLOATING_TAB_BAR_CLEARANCE + 82, backgroundColor: '#1E2226' },
          ]}
        >
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: '#FFFFFF' }}>
            Deleted "{undoTx.merchant || undoTx.description}"
          </Text>
          <Pressable
            onPress={() => undoMutation.mutate(undoTx)}
            hitSlop={8}
            style={styles.undoBtn}
          >
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#5EE396' }}>
              Undo
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Floating Add Button */}
      <Pressable
        onPress={handleOpenAdd}
        style={[
          styles.fab,
          { bottom: FLOATING_TAB_BAR_CLEARANCE + 14 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={tabType === 'income' ? 'Add income' : 'Add expense'}
      >
        <Plus size={24} color="#FFFFFF" strokeWidth={2.5} />
      </Pressable>

      {/* Bottom Sheets */}
      <AddExpenseSheet
        sheetRef={expenseSheetRef}
        currency={currency}
        editingTx={editingTx}
        recentCategorySlugs={recentCategorySlugs}
        initialType={editingTx?.type || 'expense'}
      />

      <AddIncomeSheet sheetRef={incomeSheetRef} />

      <CustomRangeSheet
        sheetRef={rangeSheetRef}
        initialFrom={dateBounds.dateFrom}
        initialTo={dateBounds.dateTo}
        onApply={({ dateFrom, dateTo }) => setCustomRange({ dateFrom, dateTo })}
      />

      <TransactionActionSheet
        sheetRef={actionSheetRef}
        transaction={actionTx}
        currency={currency}
        onEdit={(tx) => {
          setEditingTx(tx);
          expenseSheetRef.current?.present();
        }}
        onDuplicate={(tx) => duplicateMutation.mutate(tx)}
        onAskNemo={(tx) => {
          const title = tx.merchant || tx.description || tx.categoryName || 'this transaction';
          const amtStr = formatCurrency(tx.amount, { currency });
          router.push({
            pathname: '/(tabs)/nemo',
            params: {
              prompt: `Tell me about my ${amtStr} ${tx.type} "${title}" and how it affects my budget this month.`,
              context: `${tx.type} ${amtStr} (${tx.categoryName || 'Uncategorised'}) on ${tx.occurredOn}: ${title}`,
            },
          });
        }}
        onConfirmDelete={(tx) => deleteMutation.mutate(tx)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 36,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#22272B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 36,
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 13,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#22272B',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#16191D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  undoBanner: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  undoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
});
