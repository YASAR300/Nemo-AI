import { roundMoney, toMonthlyAmount } from '../utils/money.js';

function formatInrCompact(amount) {
  const n = Math.round(Number(amount || 0));
  return `₹${n.toLocaleString('en-IN')}`;
}

/**
 * Rule-based personal finance insights engine using real user data only.
 * Returns prioritized insight objects: { id, type, severity, title, body, cta: { label, route }, nemoExpression }.
 */
export function generateDashboardInsights({
  month,
  currency = 'INR',
  income,
  expenses,
  safeToSpend,
  categoryBreakdown,
  budget,
  goals,
  subscriptions,
  monthTransactions,
  prevMonthSpent,
  daysElapsed,
  daysInMonth,
}) {
  const insights = [];
  const totalSpent = Number(expenses?.spent?.amount || 0);
  const effectiveIncome =
    Number(income?.received?.amount || 0) > 0
      ? Number(income.received.amount)
      : Number(income?.expected?.amount || 0);

  // 1. Category over budget or on pace to exceed
  const overBudgetCat = (budget?.categories || []).find((c) => c.status === 'over');
  const warningBudgetCat = (budget?.categories || []).find((c) => c.status === 'warning');
  const paceRatio = daysInMonth > 0 ? Math.max(0.1, daysElapsed / daysInMonth) : 1;

  if (overBudgetCat) {
    insights.push({
      id: `budget-over-${overBudgetCat.slug}`,
      type: 'budget_over',
      severity: 'alert',
      title: `${overBudgetCat.name} is over budget`,
      body: `You spent ${formatInrCompact(overBudgetCat.spent)} vs your ${formatInrCompact(overBudgetCat.allocated)} plan (${Math.round(overBudgetCat.pct)}%).`,
      cta: { label: 'Adjust plan', route: '/(tabs)/plan' },
      nemoExpression: 'worried',
    });
  } else if (warningBudgetCat) {
    insights.push({
      id: `budget-warn-${warningBudgetCat.slug}`,
      type: 'budget_warning',
      severity: 'warning',
      title: `${warningBudgetCat.name} is nearing its limit`,
      body: `You've used ${Math.round(warningBudgetCat.pct)}% of your ${formatInrCompact(warningBudgetCat.allocated)} budget with ${Math.max(0, daysInMonth - daysElapsed)} days left.`,
      cta: { label: 'Review budget', route: '/(tabs)/plan' },
      nemoExpression: 'surprised',
    });
  } else if (budget?.total?.amount > 0 && totalSpent > 0 && paceRatio < 0.85) {
    const projectedSpend = roundMoney(totalSpent / paceRatio);
    if (projectedSpend > budget.total.amount * 1.1) {
      insights.push({
        id: `budget-pace-${month}`,
        type: 'budget_pace',
        severity: 'warning',
        title: 'Spending pace is running warm',
        body: `At this daily rate, total spend could reach ${formatInrCompact(projectedSpend)} vs your ${formatInrCompact(budget.total.amount)} budget.`,
        cta: { label: 'See breakdown', route: '/(tabs)/plan' },
        nemoExpression: 'thinking',
      });
    }
  }

  // 2. Biggest expense category
  if (categoryBreakdown?.length > 0 && totalSpent > 0) {
    const top = categoryBreakdown[0];
    insights.push({
      id: `top-cat-${top.slug}`,
      type: 'biggest_category',
      severity: 'info',
      title: `${top.name} leads your spending`,
      body: `${formatInrCompact(top.amount)} (${top.share}% of this month's ${formatInrCompact(totalSpent)} spent) went to ${top.name}.`,
      cta: { label: 'View transactions', route: '/(tabs)/money' },
      nemoExpression: 'thinking',
    });
  }

  // 3. Spending up/down vs previous month
  if (totalSpent > 0 && prevMonthSpent > 0 && (daysElapsed >= daysInMonth || daysElapsed >= 15)) {
    const diff = totalSpent - prevMonthSpent;
    const pct = Math.round((Math.abs(diff) / prevMonthSpent) * 100);
    if (pct >= 10) {
      const up = diff > 0;
      insights.push({
        id: `mom-delta-${month}`,
        type: 'month_delta',
        severity: up ? 'warning' : 'positive',
        title: up ? `Spending is up ${pct}% vs last month` : `Spending is down ${pct}% vs last month`,
        body: up
          ? `You've spent ${formatInrCompact(totalSpent)} compared to ${formatInrCompact(prevMonthSpent)} last month.`
          : `Nice pace! ${formatInrCompact(totalSpent)} spent so far vs ${formatInrCompact(prevMonthSpent)} last month.`,
        cta: { label: 'Compare trend', route: '/(tabs)/money' },
        nemoExpression: up ? 'surprised' : 'happy',
      });
    }
  }

  // 4. Safe-to-spend / leftover health
  if (effectiveIncome > 0) {
    const safeAmt = Number(safeToSpend?.amount || 0);
    if (safeAmt > 0) {
      insights.push({
        id: `safe-leftover-${month}`,
        type: 'leftover_health',
        severity: 'positive',
        title: `${formatInrCompact(safeAmt)} safely spendable`,
        body: `After covering bills and savings goals, you have a healthy cushion for the rest of the month.`,
        cta: { label: 'Ask Nemo', route: '/(tabs)/nemo' },
        nemoExpression: 'happy',
      });
    } else if (safeAmt < 0) {
      insights.push({
        id: `tight-leftover-${month}`,
        type: 'leftover_tight',
        severity: 'alert',
        title: 'This month looks tight',
        body: `Outflows and commitments exceed income by ${formatInrCompact(Math.abs(safeAmt))}. Let's trim flexible spends together.`,
        cta: { label: 'Ask Nemo', route: '/(tabs)/nemo' },
        nemoExpression: 'worried',
      });
    }
  }

  // 5. Subscriptions count & total
  if (subscriptions?.count > 0 && subscriptions.monthlyTotal > 0) {
    insights.push({
      id: `subs-summary-${month}`,
      type: 'subscriptions',
      severity: 'info',
      title: `${subscriptions.count} active subscriptions (${formatInrCompact(subscriptions.monthlyTotal)}/mo)`,
      body: `Worth a quick check in Money to make sure you still use every recurring plan.`,
      cta: { label: 'Check subscriptions', route: '/(tabs)/money' },
      nemoExpression: 'saving',
    });
  }

  // 6. Unusually large single transaction
  const expenseTxs = (monthTransactions || []).filter((t) => t.type === 'expense');
  if (expenseTxs.length >= 4 && totalSpent > 0) {
    const sortedAmts = expenseTxs.map((t) => Number(t.amount)).sort((a, b) => a - b);
    const median = sortedAmts[Math.floor(sortedAmts.length / 2)] || 1;
    const largest = expenseTxs.reduce(
      (max, cur) => (Number(cur.amount) > Number(max.amount) ? cur : max),
      expenseTxs[0]
    );
    if (
      Number(largest.amount) >= median * 3 &&
      Number(largest.amount) >= totalSpent * 0.2
    ) {
      insights.push({
        id: `large-tx-${largest.id}`,
        type: 'large_transaction',
        severity: 'info',
        title: `One big spend: ${largest.merchant || largest.description || 'Expense'}`,
        body: `${formatInrCompact(largest.amount)} made up ${Math.round((Number(largest.amount) / totalSpent) * 100)}% of this month's total spending.`,
        cta: { label: 'Inspect spend', route: '/(tabs)/money' },
        nemoExpression: 'surprised',
      });
    }
  }

  // 7. Goal pace check
  const activeGoal = (goals || []).find((g) => g.status === 'active' && g.targetAmount > 0);
  if (activeGoal) {
    const remaining = Math.max(0, activeGoal.targetAmount - activeGoal.currentAmount);
    if (activeGoal.progress >= 0.75) {
      insights.push({
        id: `goal-close-${activeGoal.id}`,
        type: 'goal_pace',
        severity: 'positive',
        title: `${activeGoal.name} is ${Math.round(activeGoal.progress * 100)}% funded!`,
        body: `Only ${formatInrCompact(remaining)} left to cross the finish line.`,
        cta: { label: 'View goals', route: '/(tabs)/plan' },
        nemoExpression: 'celebrating',
      });
    } else if (activeGoal.targetDate && activeGoal.monthlyContribution > 0) {
      const monthsLeft = Math.max(
        1,
        (Date.parse(`${activeGoal.targetDate}T00:00:00Z`) - Date.now()) / (86400000 * 30)
      );
      const neededPerMonth = remaining / monthsLeft;
      const onTrack = activeGoal.monthlyContribution >= neededPerMonth * 0.9;
      insights.push({
        id: `goal-track-${activeGoal.id}`,
        type: 'goal_pace',
        severity: onTrack ? 'positive' : 'warning',
        title: onTrack
          ? `${activeGoal.name} is on track`
          : `${activeGoal.name} needs a small boost`,
        body: onTrack
          ? `Saving ${formatInrCompact(activeGoal.monthlyContribution)}/mo keeps you right on schedule.`
          : `Requires ~${formatInrCompact(neededPerMonth)}/mo to hit your target date (${currency}).`,
        cta: { label: 'Open Plan', route: '/(tabs)/plan' },
        nemoExpression: onTrack ? 'saving' : 'thinking',
      });
    }
  }

  // 8. No-spend streak inside active month
  if (expenseTxs.length > 0 && daysElapsed >= 3) {
    const expenseDays = new Set(
      expenseTxs.map((t) => Number(String(t.occurredOn).slice(8, 10)))
    );
    let streak = 0;
    for (let d = daysElapsed; d >= 1; d -= 1) {
      if (!expenseDays.has(d)) streak += 1;
      else break;
    }
    if (streak >= 2) {
      insights.push({
        id: `no-spend-${month}-${streak}`,
        type: 'no_spend_streak',
        severity: 'positive',
        title: `${streak}-day no-spend streak!`,
        body: `You haven't logged an expense for ${streak} days straight — your safe-to-spend stays stronger.`,
        cta: { label: 'Keep it going', route: '/(tabs)/nemo' },
        nemoExpression: 'happy',
      });
    }
  }

  // Starter fallback insight when user has only onboarding estimates
  if (insights.length === 0) {
    insights.push({
      id: `welcome-${month}`,
      type: 'starter',
      severity: 'info',
      title: 'Upload a statement or log your first expense',
      body: 'Once real transactions land, Nemo replaces estimates with live spending insights automatically.',
      cta: { label: 'Upload PDF', route: '/statement/upload?from=dashboard' },
      nemoExpression: 'wave',
    });
  }

  return insights.slice(0, 8);
}
