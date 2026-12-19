import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { FileUp, Mic } from 'lucide-react-native';
import { MotiView } from 'moti';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dashboardApi, queryKeys } from '@/api';
import { Nemo, NemoEmptyState } from '@/components/nemo';
import { Button, Card, ErrorState, showToast, Text } from '@/components/ui';
import {
  BasisLegendSheet,
  BudgetCarousel,
  CashflowTrendCard,
  DashboardBlockBoundary,
  DashboardHeader,
  DashboardSkeleton,
  GoalsCarousel,
  InsightsCarousel,
  NemoInsightCard,
  QuickActionsAndRecent,
  SafeToSpendHero,
  SpendingDonutCard,
  StatTrioRow,
} from '@/features/dashboard';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTabBarStore } from '@/store/useTabBarStore';
import { useTheme } from '@/theme';

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function DashboardHomeScreen() {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const setTabBarVisible = useTabBarStore((s) => s.setTabBarVisible);
  const setHasNewInsight = useTabBarStore((s) => s.setHasNewInsight);
  const setInsightPrompt = useTabBarStore((s) => s.setInsightPrompt);

  const [month, setMonth] = useState(getCurrentMonthKey);
  const legendSheetRef = useRef(null);
  const lastY = useSharedValue(0);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: queryKeys.dashboard.month(month),
    queryFn: () => dashboardApi.getDashboard(month),
  });

  useFocusEffect(
    useCallback(() => {
      setTabBarVisible(true);
      return () => setTabBarVisible(true);
    }, [setTabBarVisible])
  );

  useEffect(() => {
    const hasAlertOrWarning = Boolean(
      data?.insights?.some((ins) => ins.severity === 'alert' || ins.severity === 'warning')
    );
    setHasNewInsight(hasAlertOrWarning);
  }, [data?.insights, setHasNewInsight]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      const dy = y - lastY.value;
      if (y <= 48) {
        runOnJS(setTabBarVisible)(true);
      } else if (dy > 14 && y > 110) {
        runOnJS(setTabBarVisible)(false);
      } else if (dy < -12) {
        runOnJS(setTabBarVisible)(true);
      }
      lastY.value = y;
    },
  });

  const openLegend = useCallback(() => {
    legendSheetRef.current?.present();
  }, []);

  const handleAskInsight = useCallback(
    (insight) => {
      const prompt = insight?.title || '';
      setInsightPrompt(prompt);
      router.push({ pathname: '/(tabs)/nemo', params: { prompt } });
    },
    [router, setInsightPrompt]
  );

  const handlePressInsightCta = useCallback(
    (insight) => {
      const target = insight?.cta?.route;
      if (target === '/statement/upload') {
        router.push('/statement/upload');
        return;
      }
      if (target === '/(tabs)/plan') {
        router.navigate('/(tabs)/plan');
        return;
      }
      if (target === '/(tabs)/money') {
        router.navigate('/(tabs)/money');
        return;
      }
      handleAskInsight(insight);
    },
    [handleAskInsight, router]
  );

  const handleQuickAction = useCallback(
    (actionKey) => {
      if (actionKey === 'statement') {
        router.push('/statement/upload');
        return;
      }
      if (actionKey === 'ask') {
        router.navigate('/(tabs)/nemo');
        return;
      }
      if (actionKey === 'expense' || actionKey === 'income') {
        showToast.info(
          'Transaction composer in Step 9',
          'For now, upload a bank PDF statement to import transactions automatically.'
        );
      }
    },
    [router]
  );

  const handleBellPress = useCallback(() => {
    const unread = data?.unreadNotificationsCount || 0;
    showToast.info(
      unread > 0 ? `${unread} unread alert${unread === 1 ? '' : 's'}` : 'All caught up',
      'Full notification inbox & reminders arrive in Step 11.'
    );
  }, [data?.unreadNotificationsCount]);

  const fallbackFirstName = user?.fullName?.trim()?.split(/\s+/)?.[0] || 'there';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 20,
            paddingHorizontal: spacing.lg,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isLoading}
            onRefresh={() => refetch()}
            tintColor={colors.brand}
            colors={[colors.brand, colors.brandDark]}
          />
        }
      >
        <View style={styles.innerMax}>
          {isRefetching && !isLoading ? (
            <MotiView
              from={{ opacity: 0, translateY: -8 }}
              animate={{ opacity: 1, translateY: 0 }}
              style={[
                styles.refreshBanner,
                { backgroundColor: colors.brandSoft, borderColor: colors.border },
              ]}
            >
              <Nemo expression="scanning" size={30} showShadow={false} interactive={false} />
              <Text variant="caption" color={colors.brandDark} style={{ fontWeight: '600' }}>
                Nemo is refreshing your latest numbers...
              </Text>
            </MotiView>
          ) : null}

          {isLoading && !data ? (
            <DashboardSkeleton />
          ) : isError && !data ? (
            <ErrorState
              title="Couldn't load your dashboard"
              message={error?.message || 'Please check your connection and try again.'}
              onRetry={() => refetch()}
            />
          ) : data ? (
            <View style={{ gap: spacing.base }}>
              <DashboardBlockBoundary title="Header" onRetry={() => refetch()}>
                <MotiView
                  from={{ opacity: 0, translateY: 8 }}
                  animate={{ opacity: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 240 }}
                >
                  <DashboardHeader
                    firstName={data.user?.firstName || fallbackFirstName}
                    month={month}
                    onChangeMonth={setMonth}
                    unreadCount={data.unreadNotificationsCount || 0}
                    onPressBell={handleBellPress}
                  />
                </MotiView>
              </DashboardBlockBoundary>

              {!data.hasAnyData ? (
                <Card
                  variant="solid"
                  elevation="sm"
                  padding={20}
                  style={{ borderWidth: 1, borderColor: colors.border }}
                >
                  <NemoEmptyState
                    expression="wave"
                    title="Ready to map your money"
                    description="Upload a bank statement PDF or update your monthly paycheck with Nemo to bring your dashboard to life."
                  />
                  <Button
                    title="Upload bank statement"
                    leftIcon={<FileUp size={17} color={colors.white} />}
                    onPress={() => router.push('/statement/upload')}
                    style={{ marginTop: spacing.md }}
                  />
                  <Button
                    title="Talk to Nemo"
                    variant="secondary"
                    leftIcon={<Mic size={17} color={colors.brandDark} />}
                    onPress={() => router.push('/(onboarding)/voice')}
                    style={{ marginTop: spacing.sm }}
                  />
                </Card>
              ) : (
                <>
                  <DashboardBlockBoundary title="Nemo assistant" onRetry={() => refetch()}>
                    <MotiView
                      from={{ opacity: 0, translateY: 12 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 260, delay: 40 }}
                    >
                      <NemoInsightCard
                        insights={data.insights}
                        safeToSpend={data.safeToSpend?.amount}
                        onAskInsight={handleAskInsight}
                      />
                    </MotiView>
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Safe to spend" onRetry={() => refetch()}>
                    <MotiView
                      from={{ opacity: 0, translateY: 14 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 280, delay: 80 }}
                    >
                      <SafeToSpendHero
                        currency={data.currency}
                        safeToSpend={data.safeToSpend}
                        safeToSpendPerDay={data.safeToSpendPerDay}
                        availableBalance={data.availableBalance}
                        income={data.income}
                        expenses={data.expenses}
                        daysLeft={data.daysLeft}
                        onOpenLegend={openLegend}
                      />
                    </MotiView>
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Cashflow stats" onRetry={() => refetch()}>
                    <MotiView
                      from={{ opacity: 0, translateY: 14 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 280, delay: 120 }}
                    >
                      <StatTrioRow
                        currency={data.currency}
                        income={data.income}
                        expenses={data.expenses}
                        savings={data.savings}
                        trend={data.trend}
                        onOpenLegend={openLegend}
                      />
                    </MotiView>
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Spending breakdown" onRetry={() => refetch()}>
                    <MotiView
                      from={{ opacity: 0, translateY: 16 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 300, delay: 160 }}
                    >
                      <SpendingDonutCard
                        currency={data.currency}
                        categoryBreakdown={data.categoryBreakdown}
                        totalSpent={data.expenses?.spent?.amount || 0}
                        onOpenLegend={openLegend}
                      />
                    </MotiView>
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Monthly budgets" onRetry={() => refetch()}>
                    <MotiView
                      from={{ opacity: 0, translateY: 16 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 300, delay: 200 }}
                    >
                      <BudgetCarousel
                        currency={data.currency}
                        budget={data.budget}
                        onPressSeePlan={() => router.navigate('/(tabs)/plan')}
                        onOpenLegend={openLegend}
                      />
                    </MotiView>
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Savings goals" onRetry={() => refetch()}>
                    <GoalsCarousel
                      currency={data.currency}
                      goals={data.goals}
                      onPressSeePlan={() => router.navigate('/(tabs)/plan')}
                    />
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="6-month trend" onRetry={() => refetch()}>
                    <CashflowTrendCard
                      currency={data.currency}
                      trend={data.trend}
                      onOpenLegend={openLegend}
                    />
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Recent activity" onRetry={() => refetch()}>
                    <QuickActionsAndRecent
                      currency={data.currency}
                      recentTransactions={data.recentTransactions}
                      onQuickAction={handleQuickAction}
                      onSeeAll={() => router.navigate('/(tabs)/money')}
                    />
                  </DashboardBlockBoundary>

                  <DashboardBlockBoundary title="Insights" onRetry={() => refetch()}>
                    <InsightsCarousel
                      insights={data.insights}
                      onPressCta={handlePressInsightCta}
                    />
                  </DashboardBlockBoundary>
                </>
              )}
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>

      <BasisLegendSheet sheetRef={legendSheetRef} />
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
  refreshBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 12,
    alignSelf: 'center',
  },
});
