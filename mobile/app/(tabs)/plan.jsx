import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Plus, Sparkles, Target } from 'lucide-react-native';
import { MotiView } from 'moti';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

function chunkPairs(list = []) {
  const rows = [];
  for (let i = 0; i < list.length; i += 2) {
    rows.push(list.slice(i, i + 2));
  }
  return rows;
}

export default function PlanTabScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const queryClient = useQueryClient();
  const { colors, fonts, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const currentMonthKey = getCurrentMonthKey();
  const [segment, setSegment] = useState(params?.segment === 'goals' ? 'goals' : 'budgets');
  const [month, setMonth] = useState(currentMonthKey);

  useEffect(() => {
    if (params?.segment === 'goals' || params?.segment === 'budgets') {
      setSegment(params.segment);
    }
  }, [params?.segment]);

  const editBudgetSheetRef = useRef(null);
  const suggestSheetRef = useRef(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [suggestEnabled, setSuggestEnabled] = useState(false);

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

  const { activeCategories, unsetCategories } = useMemo(() => {
    const all = budgetData?.categories || [];
    const active = all.filter((c) => Number(c.allocated || 0) > 0 || Number(c.spent || 0) > 0);
    const unset = all.filter(
      (c) =>
        Number(c.allocated || 0) === 0 &&
        Number(c.spent || 0) === 0 &&
        ['housing', 'groceries', 'dining', 'transport', 'utilities', 'shopping', 'entertainment', 'health', 'subscriptions'].includes(c.slug)
    );
    return { activeCategories: active, unsetCategories: unset };
  }, [budgetData?.categories]);

  const categoryRows = useMemo(() => chunkPairs(activeCategories), [activeCategories]);

  const goalsSummary = useMemo(() => {
    const totalSaved = goals.reduce((s, g) => s + Number(g.currentAmount || 0), 0);
    const totalTarget = goals.reduce((s, g) => s + Number(g.targetAmount || 0), 0);
    const reachedCount = goals.filter((g) => g.status === 'completed' || Number(g.progress || 0) >= 1).length;
    return { totalSaved, totalTarget, reachedCount };
  }, [goals]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 28,
            paddingHorizontal: spacing.lg,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brand}
            colors={[colors.brand, '#2D343B']}
          />
        }
      >
        <View style={[styles.innerMax, { gap: spacing.base }]}>
          {/* Top Editorial Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
                Plan
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                Caps that protect cashflow · Vaults that grow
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
            ) : (
              <Pressable
                onPress={() => {
                  triggerHaptic('select');
                  router.push({
                    pathname: '/(tabs)/nemo',
                    params: { prompt: `How are my ${month} budgets and savings pacing?` },
                  });
                }}
                style={[styles.askPlanPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Sparkles size={13} color={colors.brandDark} />
                <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.ink }}>
                  Ask Nemo
                </Text>
              </Pressable>
            )}
          </View>

          <SegmentedControl
            options={[
              { label: `Budgets (${activeCategories.length})`, value: 'budgets' },
              { label: `Goals (${goals.length})`, value: 'goals' },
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
              <MotiView from={{ opacity: 0, translateY: 6 }} animate={{ opacity: 1, translateY: 0 }} style={{ gap: 16 }}>
                <BudgetTotalCard
                  month={month}
                  currency={currency}
                  budget={budgetData.budget}
                  categories={budgetData.categories}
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

                {/* Explicit 2-Column Rows (never stretches vertically in Yoga!) */}
                {categoryRows.length > 0 ? (
                  <View style={{ gap: 12 }}>
                    {categoryRows.map((pair, rowIdx) => (
                      <View key={`row-${rowIdx}`} style={styles.gridRow}>
                        {pair.map((cat) => {
                          const pct = Number(cat.pctUsed || 0);
                          const statusColor =
                            cat.status === 'over'
                              ? colors.danger
                              : cat.status === 'warning'
                                ? colors.warning
                                : colors.success;
                          const badgeTone =
                            cat.status === 'over'
                              ? 'danger'
                              : cat.status === 'warning'
                                ? 'warning'
                                : 'success';

                          return (
                            <Pressable
                              key={cat.categoryId}
                              onPress={() => {
                                triggerHaptic('select');
                                setEditingCategory(cat);
                                editBudgetSheetRef.current?.present();
                              }}
                              style={styles.gridCell}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit ${cat.name} budget`}
                            >
                              <Card variant="solid" elevation="sm" padding={14} style={{ gap: 10 }}>
                                <View style={styles.bentoTop}>
                                  <CategoryIcon slug={cat.slug} color={cat.color} size={34} />
                                  <Badge
                                    label={cat.allocated === 0 ? 'Track' : `${Math.round(pct)}%`}
                                    tone={cat.allocated === 0 ? 'neutral' : badgeTone}
                                  />
                                </View>

                                <View style={{ gap: 2 }}>
                                  <Text
                                    numberOfLines={1}
                                    style={{ fontFamily: fonts.displaySemiBold, fontSize: 13.5, color: colors.ink }}
                                  >
                                    {cat.name}
                                  </Text>
                                  <Text
                                    tabular
                                    numberOfLines={1}
                                    style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.inkMuted }}
                                  >
                                    {formatCurrency(cat.spent, { currency, compact: true })}
                                    {cat.allocated > 0
                                      ? ` / ${formatCurrency(cat.allocated, { currency, compact: true })}`
                                      : ' spent'}
                                  </Text>
                                </View>

                                {cat.allocated > 0 ? (
                                  <View style={{ gap: 6 }}>
                                    <ProgressBar
                                      progress={cat.spent / cat.allocated}
                                      height={6}
                                      color={statusColor}
                                    />
                                    <Text
                                      numberOfLines={1}
                                      style={{
                                        fontFamily: fonts.bodyMedium,
                                        fontSize: 11,
                                        color: cat.remaining < 0 ? colors.danger : colors.inkMuted,
                                      }}
                                    >
                                      {cat.remaining < 0
                                        ? `${formatCurrency(Math.abs(cat.remaining), { currency, compact: true })} over`
                                        : `${formatCurrency(cat.remaining, { currency, compact: true })} left`}
                                    </Text>
                                    {cat.willExceedDayLabel ? (
                                      <View style={styles.miniWarnRow}>
                                        <AlertTriangle size={10} color={colors.warning} />
                                        <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 10, color: '#945B0A' }}>
                                          Pace: {cat.willExceedDayLabel}
                                        </Text>
                                      </View>
                                    ) : null}
                                  </View>
                                ) : (
                                  <Text variant="caption" color={colors.brandDark} style={{ fontFamily: fonts.bodySemiBold }}>
                                    + Set limit
                                  </Text>
                                )}
                              </Card>
                            </Pressable>
                          );
                        })}
                        {pair.length === 1 ? <View style={styles.gridCell} /> : null}
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Compact Unset Categories Strip */}
                {unsetCategories.length > 0 ? (
                  <Card variant="solid" elevation="sm" padding={14} style={{ gap: 10 }}>
                    <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13.5, color: colors.ink }}>
                      Add limit for another category
                    </Text>
                    <View style={styles.unsetWrap}>
                      {unsetCategories.map((cat) => (
                        <Pressable
                          key={cat.categoryId}
                          onPress={() => {
                            triggerHaptic('select');
                            setEditingCategory(cat);
                            editBudgetSheetRef.current?.present();
                          }}
                          style={[
                            styles.unsetPill,
                            { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                          ]}
                        >
                          <CategoryIcon slug={cat.slug} color={cat.color} size={22} />
                          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.ink }}>
                            {cat.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </Card>
                ) : null}
              </MotiView>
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
            <MotiView from={{ opacity: 0, translateY: 6 }} animate={{ opacity: 1, translateY: 0 }} style={{ gap: 14 }}>
              {/* Light-Dark Secondary Vault Summary Banner */}
              <LinearGradient
                colors={['#2B3137', '#363E45', '#2E3B37']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.vaultCard}
              >
                <View style={styles.vaultRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: '#B4C0BA' }}>
                      Total tucked in vaults
                    </Text>
                    <Text
                      tabular
                      style={{ fontFamily: fonts.displayBold, fontSize: 25, color: '#FFFFFF', marginTop: 2 }}
                    >
                      {formatCurrency(goalsSummary.totalSaved, { currency })}
                    </Text>
                    <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: '#78E0B1', marginTop: 2 }}>
                      Target {formatCurrency(goalsSummary.totalTarget, { currency, compact: true })} ·{' '}
                      {goalsSummary.reachedCount}/{goals.length} reached
                    </Text>
                  </View>
                  <View style={styles.vaultIconCircle}>
                    <Target size={22} color="#5EE396" />
                  </View>
                </View>
              </LinearGradient>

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
            </MotiView>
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
    backgroundColor: '#2D343B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    minHeight: 40,
  },
  askPlanPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 38,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCell: {
    flex: 1,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniWarnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  unsetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  unsetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  vaultCard: {
    borderRadius: 22,
    padding: 18,
  },
  vaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vaultIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(94,227,150,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
