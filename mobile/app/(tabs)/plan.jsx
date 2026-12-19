import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { AlertTriangle, Plus } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { budgetApi, goalApi, invalidateFinanceQueries, queryKeys } from '@/api';
import { NemoEmptyState } from '@/components/nemo';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  ErrorState,
  ProgressBar,
  SegmentedControl,
  Sheet,
  SkeletonRow,
  Text,
  showToast,
} from '@/components/ui';
import { BudgetEditSheet, BudgetSuggestSheet, BudgetTotalCard } from '@/features/budget';
import {
  CreateGoalSheet,
  GoalCardItem,
  GoalCelebrationModal,
  GoalContributeSheet,
} from '@/features/goals';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function PlanTabScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, fonts, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const currentMonthKey = getCurrentMonthKey();
  const [segment, setSegment] = useState('budgets');
  const [month, setMonth] = useState(currentMonthKey);

  // Budget sheets
  const editBudgetSheetRef = useRef(null);
  const suggestSheetRef = useRef(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [suggestEnabled, setSuggestEnabled] = useState(false);

  // Goal sheets
  const createGoalSheetRef = useRef(null);
  const contributeSheetRef = useRef(null);
  const deleteGoalSheetRef = useRef(null);
  const [activeGoal, setActiveGoal] = useState(null);
  const [contributeMode, setContributeMode] = useState('add');
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [celebrationGoal, setCelebrationGoal] = useState(null);

  const budgetQuery = useQuery({
    queryKey: queryKeys.budgets.month(month),
    queryFn: () => budgetApi.getMonth(month),
  });

  const goalsQuery = useQuery({
    queryKey: queryKeys.goals.list({ page: 1, limit: 50 }),
    queryFn: () => goalApi.list({ page: 1, limit: 50 }),
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id) => goalApi.remove(id),
    onSuccess: async () => {
      triggerHaptic('success');
      deleteGoalSheetRef.current?.dismiss();
      setGoalToDelete(null);
      await invalidateFinanceQueries(queryClient);
      showToast.info('Goal deleted');
    },
    onError: (err) => showToast.error('Could not delete goal', err?.message),
  });

  const handleRefresh = useCallback(async () => {
    await Promise.all([budgetQuery.refetch(), goalsQuery.refetch()]);
  }, [budgetQuery, goalsQuery]);

  const budgetData = budgetQuery.data;
  const goals = goalsQuery.data?.items || [];
  const isRefreshing = (budgetQuery.isRefetching || goalsQuery.isRefetching) && !budgetQuery.isPending;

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
            onRefresh={handleRefresh}
            tintColor={colors.brand}
            colors={[colors.brand, '#22272B']}
          />
        }
      >
        <View style={[styles.innerMax, { gap: spacing.base }]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
                Plan
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                Monthly category limits & savings goals
              </Text>
            </View>
            {segment === 'goals' ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('tap');
                  createGoalSheetRef.current?.present();
                }}
                style={styles.newGoalBtn}
                accessibilityRole="button"
                accessibilityLabel="Create new savings goal"
              >
                <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: '#FFFFFF' }}>
                  New goal
                </Text>
              </Pressable>
            ) : null}
          </View>

          <SegmentedControl
            options={[
              { label: 'Budgets', value: 'budgets' },
              { label: 'Goals', value: 'goals' },
            ]}
            value={segment}
            onChange={setSegment}
          />

          {segment === 'budgets' ? (
            budgetQuery.isPending ? (
              <Card variant="solid" elevation="sm" padding={16}>
                <View style={{ gap: 10 }}>
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                </View>
              </Card>
            ) : budgetQuery.isError ? (
              <ErrorState
                title="Couldn't load budgets"
                message={budgetQuery.error?.message || 'Try refreshing.'}
                onRetry={() => budgetQuery.refetch()}
              />
            ) : budgetData ? (
              <>
                <BudgetTotalCard
                  month={month}
                  currency={currency}
                  budget={budgetData.budget}
                  onPrevMonth={() => setMonth((m) => shiftMonth(m, -1))}
                  onNextMonth={() => setMonth((m) => shiftMonth(m, 1))}
                  disableNext={month >= currentMonthKey}
                  onEditTotal={() => {
                    setEditingCategory(null);
                    editBudgetSheetRef.current?.present();
                  }}
                  onOpenSuggest={() => {
                    setSuggestEnabled(true);
                    suggestSheetRef.current?.present();
                  }}
                />

                <View style={styles.sectionTitleRow}>
                  <Text variant="h3">Category limits</Text>
                  <Text variant="caption" color={colors.inkMuted}>
                    Tap any card to adjust
                  </Text>
                </View>

                <View style={{ gap: 10 }}>
                  {(budgetData.categories || [])
                    .filter((c) => c.allocated > 0 || c.spent > 0 || ['housing', 'groceries', 'dining', 'transport', 'utilities', 'shopping'].includes(c.slug))
                    .map((cat) => {
                      const pct = Number(cat.pctUsed || 0);
                      const statusColor =
                        cat.status === 'over'
                          ? colors.danger
                          : cat.status === 'warning'
                            ? colors.warning
                            : cat.status === 'unset'
                              ? colors.border
                              : colors.success;
                      const badgeTone =
                        cat.status === 'over'
                          ? 'danger'
                          : cat.status === 'warning'
                            ? 'warning'
                            : cat.status === 'unset'
                              ? 'neutral'
                              : 'success';

                      return (
                        <Pressable
                          key={cat.categoryId}
                          onPress={() => {
                            triggerHaptic('select');
                            setEditingCategory(cat);
                            editBudgetSheetRef.current?.present();
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${cat.name} budget`}
                        >
                          <Card variant="solid" elevation="sm" padding={15}>
                            <View style={styles.catTop}>
                              <CategoryIcon slug={cat.slug} color={cat.color} size={38} />
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                  numberOfLines={1}
                                  style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}
                                >
                                  {cat.name}
                                </Text>
                                <Text variant="caption" color={colors.inkMuted}>
                                  {cat.allocated > 0
                                    ? `${formatCurrency(cat.spent, { currency })} of ${formatCurrency(cat.allocated, { currency })}`
                                    : cat.spent > 0
                                      ? `${formatCurrency(cat.spent, { currency })} spent · tap to set limit`
                                      : 'Tap to set limit'}
                                </Text>
                              </View>
                              <Badge
                                label={
                                  cat.allocated === 0
                                    ? 'Unset'
                                    : cat.status === 'over'
                                      ? `${Math.round(pct)}% over`
                                      : `${Math.round(pct)}%`
                                }
                                tone={badgeTone}
                              />
                            </View>

                            {cat.allocated > 0 ? (
                              <>
                                <ProgressBar
                                  progress={cat.spent / cat.allocated}
                                  height={8}
                                  color={statusColor}
                                  style={{ marginTop: 12 }}
                                />
                                <View style={styles.catFooter}>
                                  <Text
                                    style={{
                                      fontFamily: fonts.bodyMedium,
                                      fontSize: 11.5,
                                      color: cat.remaining < 0 ? colors.danger : colors.inkMuted,
                                    }}
                                  >
                                    {cat.remaining < 0
                                      ? `${formatCurrency(Math.abs(cat.remaining), { currency })} over limit`
                                      : `${formatCurrency(cat.remaining, { currency })} left`}
                                  </Text>

                                  {cat.willExceedDayLabel ? (
                                    <View style={[styles.paceWarn, { backgroundColor: colors.warningSoft }]}>
                                      <AlertTriangle size={11} color={colors.warning} />
                                      <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: '#945B0A' }}>
                                        On pace to exceed on the {cat.willExceedDayLabel}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                              </>
                            ) : null}
                          </Card>
                        </Pressable>
                      );
                    })}
                </View>
              </>
            ) : null
          ) : goalsQuery.isPending ? (
            <Card variant="solid" elevation="sm" padding={16}>
              <View style={{ gap: 10 }}>
                <SkeletonRow />
                <SkeletonRow />
              </View>
            </Card>
          ) : goals.length === 0 ? (
            <NemoEmptyState
              expression="saving"
              title="Set your first savings goal"
              description="Whether it's an emergency buffer, new gadget, or trip — Nemo tracks your pace and celebrates every milestone."
              actionLabel="Create a goal"
              onAction={() => createGoalSheetRef.current?.present()}
            />
          ) : (
            <View style={{ gap: 12 }}>
              {goals.map((g) => (
                <GoalCardItem
                  key={g.id}
                  goal={g}
                  currency={currency}
                  onAddMoney={(goal) => {
                    setActiveGoal(goal);
                    setContributeMode('add');
                    contributeSheetRef.current?.present();
                  }}
                  onWithdraw={(goal) => {
                    setActiveGoal(goal);
                    setContributeMode('withdraw');
                    contributeSheetRef.current?.present();
                  }}
                  onDelete={(goal) => {
                    setGoalToDelete(goal);
                    deleteGoalSheetRef.current?.present();
                  }}
                  onCelebrateView={(goal) => setCelebrationGoal(goal)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Budget Sheets */}
      <BudgetEditSheet
        sheetRef={editBudgetSheetRef}
        month={month}
        currency={currency}
        targetCategory={editingCategory}
        totalCap={budgetData?.budget?.totalAmount || 0}
        onAskNemo={(cat) => {
          const prompt = cat
            ? `How is my ${cat.name} budget doing for ${month}, and can I trim anything?`
            : `Review my overall ${month} monthly budget and tell me where I can optimize.`;
          const context = cat
            ? `Category budget ${cat.name} (${month}): spent ${cat.spent}, limit ${cat.allocated}`
            : `Overall monthly budget (${month}): cap ${budgetData?.budget?.totalAmount || 0}`;
          router.push({ pathname: '/(tabs)/nemo', params: { prompt, context } });
        }}
      />

      <BudgetSuggestSheet
        sheetRef={suggestSheetRef}
        month={month}
        currency={currency}
        enabled={suggestEnabled}
      />

      {/* Goal Sheets */}
      <CreateGoalSheet sheetRef={createGoalSheetRef} />

      <GoalContributeSheet
        sheetRef={contributeSheetRef}
        goal={activeGoal}
        initialMode={contributeMode}
        currency={currency}
        onGoalReached={(reachedGoal) => setCelebrationGoal(reachedGoal)}
      />

      <Sheet
        ref={deleteGoalSheetRef}
        snapPoints={['36%']}
        title={`Delete "${goalToDelete?.name || 'goal'}"?`}
        subtitle="Its contribution history will also be removed."
      >
        <View style={{ gap: spacing.sm }}>
          <Button
            title="Yes, delete goal"
            variant="danger"
            size="lg"
            fullWidth
            loading={deleteGoalMutation.isPending}
            onPress={() => goalToDelete && deleteGoalMutation.mutate(goalToDelete.id)}
          />
          <Button
            title="Keep goal"
            variant="secondary"
            fullWidth
            onPress={() => deleteGoalSheetRef.current?.dismiss()}
          />
        </View>
      </Sheet>

      <GoalCelebrationModal
        visible={Boolean(celebrationGoal)}
        goal={celebrationGoal}
        currency={currency}
        onClose={() => setCelebrationGoal(null)}
      />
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
    gap: 10,
  },
  newGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#22272B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    minHeight: 40,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  catTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  catFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  paceWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
});
