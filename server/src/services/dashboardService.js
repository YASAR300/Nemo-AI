import { query } from '../db/pool.js';
import { roundMoney, toMonthlyAmount } from '../utils/money.js';
import { generateDashboardInsights } from './insights.js';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatPgDate(val) {
  if (!val) return null;
  if (val instanceof Date) {
    const yyyy = String(val.getFullYear()).padStart(4, '0');
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).slice(0, 10);
}

function getMonthBounds(monthStr) {
  const [yStr, mStr] = monthStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const start = `${yStr}-${mStr}-01`;
  const end = `${yStr}-${mStr}-${String(daysInMonth).padStart(2, '0')}`;

  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  const py = prevDate.getUTCFullYear();
  const pm = String(prevDate.getUTCMonth() + 1).padStart(2, '0');
  const prevDays = new Date(Date.UTC(py, Number(pm), 0)).getUTCDate();
  const prevStart = `${py}-${pm}-01`;
  const prevEnd = `${py}-${pm}-${String(prevDays).padStart(2, '0')}`;

  const trendStartDate = new Date(Date.UTC(year, month - 6, 1));
  const ty = trendStartDate.getUTCFullYear();
  const tm = String(trendStartDate.getUTCMonth() + 1).padStart(2, '0');
  const trendStart = `${ty}-${tm}-01`;

  const trendMonths = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    trendMonths.push({
      month: key,
      label: SHORT_MONTHS[d.getUTCMonth()],
    });
  }

  return {
    year,
    month,
    daysInMonth,
    start,
    end,
    prevStart,
    prevEnd,
    trendStart,
    trendMonths,
  };
}

function computeDaysTiming(monthStr, daysInMonth) {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const curKey = `${curY}-${String(curM).padStart(2, '0')}`;

  if (monthStr === curKey) {
    const today = now.getDate();
    return {
      daysElapsed: today,
      daysLeft: Math.max(1, daysInMonth - today + 1),
    };
  }
  if (monthStr < curKey) {
    return { daysElapsed: daysInMonth, daysLeft: 0 };
  }
  return { daysElapsed: 0, daysLeft: daysInMonth };
}

/**
 * Aggregate all personalised dashboard data in fast parallel SQL queries.
 * Every numeric metric carries explicit `basis: 'actual' | 'estimate'`.
 */
export async function getDashboardData(userId, requestedMonth) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = requestedMonth || defaultMonth;
  const bounds = getMonthBounds(month);
  const { daysElapsed, daysLeft } = computeDaysTiming(month, bounds.daysInMonth);

  const [
    profileRes,
    incomeSourcesRes,
    recurringRes,
    debtsRes,
    monthTotalsRes,
    prevTotalsRes,
    catBreakdownRes,
    budgetRes,
    trendRes,
    goalsRes,
    recentTxRes,
    monthTxRes,
    unreadNotifRes,
  ] = await Promise.all([
    query(
      `SELECT u.full_name, p.currency, p.current_savings, p.month_start_day, p.draft
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [userId]
    ),
    query(
      'SELECT id, name, type, amount, frequency, source FROM income_sources WHERE user_id = $1 AND is_active = true',
      [userId]
    ),
    query(
      `SELECT r.id, r.name, r.kind, r.amount, r.frequency, r.category_id, c.slug AS category_slug
       FROM recurring_items r
       LEFT JOIN categories c ON c.id = r.category_id
       WHERE r.user_id = $1 AND r.is_active = true`,
      [userId]
    ),
    query('SELECT id, name, balance, monthly_payment FROM debts WHERE user_id = $1', [userId]),
    query(
      `SELECT type, COALESCE(SUM(amount), 0) AS total, COUNT(*)::int AS count
       FROM transactions
       WHERE user_id = $1 AND excluded = false AND occurred_on BETWEEN $2 AND $3
       GROUP BY type`,
      [userId, bounds.start, bounds.end]
    ),
    query(
      `SELECT type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
       WHERE user_id = $1 AND excluded = false AND occurred_on BETWEEN $2 AND $3
       GROUP BY type`,
      [userId, bounds.prevStart, bounds.prevEnd]
    ),
    query(
      `SELECT c.id AS category_id,
              COALESCE(c.slug, 'other_expense') AS slug,
              COALESCE(c.name, 'Other Expense') AS name,
              COALESCE(c.icon, 'circle-ellipsis') AS icon,
              COALESCE(c.color, '#64748B') AS color,
              COALESCE(SUM(CASE WHEN t.occurred_on BETWEEN $2 AND $3 THEN t.amount ELSE 0 END), 0) AS cur_total,
              COALESCE(SUM(CASE WHEN t.occurred_on BETWEEN $4 AND $5 THEN t.amount ELSE 0 END), 0) AS prev_total
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.excluded = false
         AND t.type = 'expense'
         AND t.occurred_on BETWEEN $4 AND $3
       GROUP BY c.id, c.slug, c.name, c.icon, c.color
       HAVING COALESCE(SUM(CASE WHEN t.occurred_on BETWEEN $2 AND $3 THEN t.amount ELSE 0 END), 0) > 0
       ORDER BY cur_total DESC`,
      [userId, bounds.start, bounds.end, bounds.prevStart, bounds.prevEnd]
    ),
    query(
      `SELECT b.id AS budget_id, b.month, b.total_amount
       FROM budgets b
       WHERE b.user_id = $1
       ORDER BY (b.month = $2::date) DESC, b.month DESC
       LIMIT 1`,
      [userId, bounds.start]
    ),
    query(
      `SELECT to_char(date_trunc('month', occurred_on), 'YYYY-MM') AS ym,
              type,
              COALESCE(SUM(amount), 0) AS total
       FROM transactions
       WHERE user_id = $1
         AND excluded = false
         AND occurred_on BETWEEN $2 AND $3
       GROUP BY 1, 2
       ORDER BY 1 ASC`,
      [userId, bounds.trendStart, bounds.end]
    ),
    query(
      `SELECT id, name, icon, color, target_amount, current_amount, target_date, monthly_contribution, status
       FROM goals
       WHERE user_id = $1 AND status IN ('active','completed')
       ORDER BY priority ASC, created_at ASC`,
      [userId]
    ),
    query(
      `SELECT t.id, t.type, t.amount, t.description, t.merchant, t.occurred_on, t.source,
              COALESCE(c.slug, CASE WHEN t.type = 'income' THEN 'other_income' ELSE 'other_expense' END) AS category_slug,
              COALESCE(c.name, CASE WHEN t.type = 'income' THEN 'Other Income' ELSE 'Other Expense' END) AS category_name,
              COALESCE(c.icon, 'circle-ellipsis') AS category_icon,
              COALESCE(c.color, '#64748B') AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1 AND t.excluded = false AND t.occurred_on BETWEEN $2 AND $3
       ORDER BY t.occurred_on DESC, t.created_at DESC
       LIMIT 5`,
      [userId, bounds.start, bounds.end]
    ),
    query(
      `SELECT id, type, amount, description, merchant, occurred_on, category_id
       FROM transactions
       WHERE user_id = $1 AND excluded = false AND occurred_on BETWEEN $2 AND $3
       ORDER BY occurred_on ASC`,
      [userId, bounds.start, bounds.end]
    ),
    query(
      'SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND read_at IS NULL',
      [userId]
    ),
  ]);

  const profileRow = profileRes.rows[0] || {};
  const currency = profileRow.currency || 'INR';
  const fullName = profileRow.full_name || '';
  const firstName = fullName.trim().split(/\s+/)[0] || 'there';

  // Month actual totals
  let receivedActual = 0;
  let spentActual = 0;
  let monthTxCount = 0;
  for (const row of monthTotalsRes.rows) {
    monthTxCount += Number(row.count || 0);
    if (row.type === 'income') receivedActual = roundMoney(row.total);
    if (row.type === 'expense') spentActual = roundMoney(row.total);
  }

  let prevMonthSpent = 0;
  for (const row of prevTotalsRes.rows) {
    if (row.type === 'expense') prevMonthSpent = roundMoney(row.total);
  }

  // Income expected (estimate)
  const expectedIncome = roundMoney(
    incomeSourcesRes.rows.reduce((sum, r) => sum + toMonthlyAmount(r.amount, r.frequency), 0)
  );

  // Upcoming committed bills & debt EMIs not yet paid this month
  const paidExpenseRows = monthTxRes.rows.filter((t) => t.type === 'expense');
  const paidCategories = new Set(paidExpenseRows.map((t) => t.category_id).filter(Boolean));
  const paidText = paidExpenseRows
    .map((t) => `${t.merchant || ''} ${t.description || ''}`.toLowerCase())
    .join(' | ');

  let upcomingCommitted = 0;
  let unpaidBillsCount = 0;
  let subsCount = 0;
  let subsMonthlyTotal = 0;

function hasWordToken(haystack, token) {
  if (!token || token.length < 3) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

  for (const item of recurringRes.rows) {
    const monthlyAmt = toMonthlyAmount(item.amount, item.frequency);
    if (item.kind === 'subscription') {
      subsCount += 1;
      subsMonthlyTotal = roundMoney(subsMonthlyTotal + monthlyAmt);
    }

    const nameToken = String(item.name || '').toLowerCase().split(/\s+/)[0];
    const paidByCat = item.category_id && paidCategories.has(item.category_id);
    const paidByName = hasWordToken(paidText, nameToken);
    if (!paidByCat && !paidByName) {
      upcomingCommitted = roundMoney(upcomingCommitted + monthlyAmt);
      unpaidBillsCount += 1;
    }
  }

  for (const d of debtsRes.rows) {
    const emi = roundMoney(d.monthly_payment || 0);
    if (emi <= 0) continue;
    const debtWords = String(d.name || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const debtToken = debtWords[0] || '';
    const paidByDebtName = hasWordToken(paidText, String(d.name || '').toLowerCase());
    const paidByTokenAndAmount =
      hasWordToken(paidText, debtToken) &&
      paidExpenseRows.some((t) => Math.abs(Number(t.amount) - emi) / emi <= 0.15);
    if (!paidByDebtName && !paidByTokenAndAmount) {
      upcomingCommitted = roundMoney(upcomingCommitted + emi);
      unpaidBillsCount += 1;
    }
  }

  // Savings & Goals
  const goals = goalsRes.rows.map((g) => {
    const targetAmount = roundMoney(g.target_amount);
    const currentAmount = roundMoney(g.current_amount);
    const progress = targetAmount > 0 ? Math.min(1, Math.round((currentAmount / targetAmount) * 1000) / 1000) : 0;
    return {
      id: g.id,
      name: g.name,
      icon: g.icon || 'sparkles',
      color: g.color || '#3FA66B',
      targetAmount,
      currentAmount,
      progress,
      targetDate: formatPgDate(g.target_date),
      monthlyContribution: roundMoney(g.monthly_contribution),
      status: g.status,
      basis: 'actual',
    };
  });

  const savingsTarget = roundMoney(
    goals
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + Number(g.monthlyContribution || 0), 0)
  );

  const currentSavingsVal = roundMoney(profileRow.current_savings || 0);
  const usingActualIncome = receivedActual > 0;
  const effectiveIncome = usingActualIncome ? receivedActual : expectedIncome;

  const availableBalanceVal = roundMoney(receivedActual - spentActual);
  const safeToSpendVal = roundMoney(
    effectiveIncome - spentActual - upcomingCommitted - savingsTarget
  );
  const safeToSpendBasis =
    usingActualIncome && upcomingCommitted === 0 && savingsTarget === 0 ? 'actual' : 'estimate';

  const safeToSpendPerDayVal =
    daysLeft > 0
      ? roundMoney(Math.max(0, safeToSpendVal) / daysLeft)
      : roundMoney(Math.max(0, safeToSpendVal));

  const thisMonthSavedVal = roundMoney(effectiveIncome - spentActual - upcomingCommitted);
  const savingsRateVal =
    effectiveIncome > 0
      ? Math.max(-100, Math.min(100, Math.round((thisMonthSavedVal / effectiveIncome) * 1000) / 10))
      : 0;
  const monthSavedBasis = usingActualIncome && upcomingCommitted === 0 ? 'actual' : 'estimate';

  // Category breakdown + delta vs previous month
  const categoryBreakdown = catBreakdownRes.rows.map((r) => {
    const amount = roundMoney(r.cur_total);
    const prevAmount = roundMoney(r.prev_total);
    const delta = roundMoney(amount - prevAmount);
    const deltaPct = prevAmount > 0 ? Math.round((delta / prevAmount) * 100) : null;
    return {
      categoryId: r.category_id,
      slug: r.slug,
      name: r.name,
      icon: r.icon,
      color: r.color,
      amount,
      share: spentActual > 0 ? Math.round((amount / spentActual) * 1000) / 10 : 0,
      prevAmount,
      delta,
      deltaPct,
      basis: 'actual',
    };
  });

  // Budget + per-category status
  let budgetPayload = {
    total: { amount: 0, basis: 'estimate' },
    spent: { amount: spentActual, basis: 'actual' },
    remaining: { amount: 0, basis: 'estimate' },
    categories: [],
  };

  const budgetRow = budgetRes.rows[0];
  if (budgetRow) {
    const catBudgetsRes = await query(
      `SELECT cb.category_id, cb.allocated_amount,
              c.slug, c.name, c.icon, c.color
       FROM category_budgets cb
       JOIN categories c ON c.id = cb.category_id
       WHERE cb.budget_id = $1 AND cb.user_id = $2
       ORDER BY cb.allocated_amount DESC`,
      [budgetRow.budget_id, userId]
    );

    const spentBySlug = new Map(categoryBreakdown.map((c) => [c.slug, c.amount]));
    const budgetCats = catBudgetsRes.rows.map((cb) => {
      const allocated = roundMoney(cb.allocated_amount);
      const catSpent = roundMoney(spentBySlug.get(cb.slug) || 0);
      const pct = allocated > 0 ? Math.round((catSpent / allocated) * 1000) / 10 : 0;
      const status = pct > 100 ? 'over' : pct >= 75 ? 'warning' : 'under';
      return {
        categoryId: cb.category_id,
        slug: cb.slug,
        name: cb.name,
        icon: cb.icon,
        color: cb.color,
        allocated,
        spent: catSpent,
        remaining: roundMoney(allocated - catSpent),
        pct,
        status,
        basis: catSpent > 0 ? 'actual' : 'estimate',
      };
    });

    const totalBudget = roundMoney(budgetRow.total_amount);
    budgetPayload = {
      total: { amount: totalBudget, basis: 'estimate' },
      spent: { amount: spentActual, basis: 'actual' },
      remaining: { amount: roundMoney(totalBudget - spentActual), basis: spentActual > 0 ? 'actual' : 'estimate' },
      categories: budgetCats,
    };
  }

  // 6-month trend array
  const trendMap = new Map();
  for (const tm of bounds.trendMonths) {
    trendMap.set(tm.month, {
      month: tm.month,
      label: tm.label,
      income: 0,
      expense: 0,
      basis: 'actual',
    });
  }
  for (const row of trendRes.rows) {
    const entry = trendMap.get(row.ym);
    if (!entry) continue;
    if (row.type === 'income') entry.income = roundMoney(row.total);
    if (row.type === 'expense') entry.expense = roundMoney(row.total);
  }
  const trend = Array.from(trendMap.values());

  const recentTransactions = recentTxRes.rows.map((r) => ({
    id: r.id,
    type: r.type,
    amount: roundMoney(r.amount),
    description: r.description || '',
    merchant: r.merchant || r.description || 'Transaction',
    occurredOn: formatPgDate(r.occurred_on),
    source: r.source,
    categorySlug: r.category_slug,
    categoryName: r.category_name,
    categoryIcon: r.category_icon,
    categoryColor: r.category_color,
    basis: 'actual',
  }));

  const incomeObj = {
    received: { amount: receivedActual, basis: 'actual' },
    expected: { amount: expectedIncome, basis: 'estimate' },
  };
  const expensesObj = {
    spent: { amount: spentActual, basis: 'actual' },
    upcomingCommitted: {
      amount: upcomingCommitted,
      count: unpaidBillsCount,
      basis: 'estimate',
    },
  };
  const safeToSpendObj = { amount: safeToSpendVal, basis: safeToSpendBasis };

  const insights = generateDashboardInsights({
    month,
    currency,
    income: incomeObj,
    expenses: expensesObj,
    safeToSpend: safeToSpendObj,
    categoryBreakdown,
    budget: budgetPayload,
    goals,
    subscriptions: { count: subsCount, monthlyTotal: subsMonthlyTotal },
    monthTransactions: monthTxRes.rows.map((t) => ({
      ...t,
      occurredOn: formatPgDate(t.occurred_on),
    })),
    prevMonthSpent,
    daysElapsed,
    daysInMonth: bounds.daysInMonth,
  });

  return {
    month,
    currency,
    user: { firstName, fullName },
    hasAnyData: monthTxCount > 0 || expectedIncome > 0 || currentSavingsVal > 0 || goals.length > 0,
    hasTransactions: monthTxCount > 0,
    unreadNotificationsCount: Number(unreadNotifRes.rows[0]?.cnt || 0),
    daysLeft,
    daysElapsed,
    daysInMonth: bounds.daysInMonth,
    income: incomeObj,
    expenses: expensesObj,
    availableBalance: { amount: availableBalanceVal, basis: 'actual' },
    safeToSpend: safeToSpendObj,
    safeToSpendPerDay: { amount: safeToSpendPerDayVal, basis: safeToSpendBasis },
    savingsTarget: { amount: savingsTarget, basis: 'estimate' },
    savings: {
      currentSavings: { amount: currentSavingsVal, basis: 'estimate' },
      thisMonthSaved: { amount: thisMonthSavedVal, basis: monthSavedBasis },
      savingsRate: { value: savingsRateVal, basis: monthSavedBasis },
    },
    categoryBreakdown,
    budget: budgetPayload,
    trend,
    goals,
    recentTransactions,
    insights,
  };
}
