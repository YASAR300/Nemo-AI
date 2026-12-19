import { query, withTransaction } from '../db/pool.js';
import { roundMoney, toMonthlyAmount } from '../utils/money.js';
import { onFinancialMutation } from './spendingAlerts.js';

function getOrdinal(day) {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function getMonthContext(monthStr) {
  const now = new Date();
  const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = monthStr || curKey;
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const start = `${month}-01`;
  const end = `${month}-${String(daysInMonth).padStart(2, '0')}`;

  let daysElapsed = daysInMonth;
  let daysLeft = 0;
  const isCurrentMonth = month === curKey;
  if (isCurrentMonth) {
    daysElapsed = Math.max(1, now.getDate());
    daysLeft = Math.max(0, daysInMonth - daysElapsed);
  } else if (month > curKey) {
    daysElapsed = 0;
    daysLeft = daysInMonth;
  }

  return { month, start, end, daysInMonth, daysElapsed, daysLeft, isCurrentMonth };
}

/**
 * Compute status, linear pace projection, and will-exceed-on date for a month's budget.
 */
export async function getBudgetForMonth(userId, requestedMonth) {
  const ctx = getMonthContext(requestedMonth);

  const [budgetRes, catsRes, spentRes] = await Promise.all([
    query(
      'SELECT id, month, total_amount FROM budgets WHERE user_id = $1 AND month = $2::date LIMIT 1',
      [userId, ctx.start]
    ),
    query(
      `SELECT id, slug, name, icon, color, sort_order
       FROM categories
       WHERE type = 'expense' AND (user_id IS NULL OR user_id = $1)
       ORDER BY sort_order ASC, name ASC`,
      [userId]
    ),
    query(
      `SELECT COALESCE(c.slug, 'other_expense') AS slug,
              COALESCE(SUM(t.amount), 0) AS spent
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.excluded = false
         AND t.type = 'expense'
         AND t.occurred_on BETWEEN $2::date AND $3::date
       GROUP BY 1`,
      [userId, ctx.start, ctx.end]
    ),
  ]);

  const budgetRow = budgetRes.rows[0] || null;
  let catBudgetsRows = [];
  if (budgetRow) {
    const cbRes = await query(
      `SELECT cb.category_id, cb.allocated_amount, c.slug
       FROM category_budgets cb
       JOIN categories c ON c.id = cb.category_id
       WHERE cb.budget_id = $1 AND cb.user_id = $2`,
      [budgetRow.id, userId]
    );
    catBudgetsRows = cbRes.rows;
  }

  const allocatedBySlug = new Map(catBudgetsRows.map((r) => [r.slug, roundMoney(r.allocated_amount)]));
  const spentBySlug = new Map(spentRes.rows.map((r) => [r.slug, roundMoney(r.spent)]));

  let totalSpent = 0;
  for (const val of spentBySlug.values()) {
    totalSpent = roundMoney(totalSpent + val);
  }

  const categories = catsRes.rows.map((c) => {
    const allocated = allocatedBySlug.get(c.slug) ?? 0;
    const spent = spentBySlug.get(c.slug) ?? 0;
    const remaining = roundMoney(allocated - spent);
    const pctUsed = allocated > 0 ? Math.round((spent / allocated) * 1000) / 10 : spent > 0 ? 100 : 0;
    const status =
      allocated === 0 && spent === 0
        ? 'unset'
        : allocated > 0 && spent > allocated
          ? 'over'
          : allocated > 0 && pctUsed >= 75
            ? 'warning'
            : 'under';

    const dailyPace = ctx.daysElapsed > 0 ? spent / ctx.daysElapsed : 0;
    const projectedSpend =
      ctx.isCurrentMonth && ctx.daysElapsed > 0
        ? roundMoney(dailyPace * ctx.daysInMonth)
        : spent;

    let willExceedOn = null;
    let willExceedDayLabel = null;
    if (
      ctx.isCurrentMonth &&
      ctx.daysLeft > 0 &&
      allocated > 0 &&
      spent <= allocated &&
      dailyPace > 0 &&
      projectedSpend > allocated
    ) {
      const exceedDay = Math.min(
        ctx.daysInMonth,
        Math.max(ctx.daysElapsed + 1, Math.ceil(allocated / dailyPace))
      );
      willExceedOn = `${ctx.month}-${String(exceedDay).padStart(2, '0')}`;
      willExceedDayLabel = getOrdinal(exceedDay);
    }

    return {
      categoryId: c.id,
      slug: c.slug,
      name: c.name,
      icon: c.icon,
      color: c.color,
      allocated,
      spent,
      remaining,
      pctUsed,
      status,
      projectedSpend,
      willExceedOn,
      willExceedDayLabel,
    };
  });

  const sumCategories = roundMoney(categories.reduce((s, c) => s + c.allocated, 0));
  const totalAmount = budgetRow ? roundMoney(budgetRow.total_amount) : sumCategories;
  const remaining = roundMoney(totalAmount - totalSpent);
  const pctUsed = totalAmount > 0 ? Math.round((totalSpent / totalAmount) * 1000) / 10 : 0;
  const projectedTotalSpend =
    ctx.isCurrentMonth && ctx.daysElapsed > 0
      ? roundMoney((totalSpent / ctx.daysElapsed) * ctx.daysInMonth)
      : totalSpent;

  return {
    month: ctx.month,
    daysInMonth: ctx.daysInMonth,
    daysElapsed: ctx.daysElapsed,
    daysLeft: ctx.daysLeft,
    isCurrentMonth: ctx.isCurrentMonth,
    budget: {
      id: budgetRow?.id || null,
      totalAmount,
      totalSpent,
      remaining,
      pctUsed,
      projectedTotalSpend,
      status:
        totalAmount > 0 && totalSpent > totalAmount
          ? 'over'
          : totalAmount > 0 && pctUsed >= 75
            ? 'warning'
            : 'under',
    },
    categories,
  };
}

/**
 * Upsert total and per-category budget for a given YYYY-MM month.
 */
export async function upsertBudgetForMonth(userId, month, payload) {
  const monthStart = `${month}-01`;

  const catLookupRes = await query(
    `SELECT id, slug FROM categories WHERE type = 'expense' AND (user_id IS NULL OR user_id = $1)`,
    [userId]
  );
  const idBySlug = new Map(catLookupRes.rows.map((r) => [r.slug, r.id]));
  const validIds = new Set(catLookupRes.rows.map((r) => r.id));

  await withTransaction(async (client) => {
    let totalAmount = payload.totalAmount;
    const catList = Array.isArray(payload.categories) ? payload.categories : null;
    if (totalAmount === undefined && catList) {
      totalAmount = roundMoney(catList.reduce((s, c) => s + Number(c.allocatedAmount || 0), 0));
    }

    const budgetRes = await client.query(
      `INSERT INTO budgets (user_id, month, total_amount)
       VALUES ($1, $2::date, $3)
       ON CONFLICT (user_id, month) DO UPDATE SET
         total_amount = EXCLUDED.total_amount,
         updated_at = now()
       RETURNING id`,
      [userId, monthStart, roundMoney(totalAmount || 0)]
    );
    const budgetId = budgetRes.rows[0].id;

    if (catList) {
      for (const item of catList) {
        const resolvedCatId =
          (item.categoryId && validIds.has(item.categoryId) ? item.categoryId : null) ||
          (item.categorySlug ? idBySlug.get(item.categorySlug) : null);
        if (!resolvedCatId) continue;

        const amt = roundMoney(item.allocatedAmount || 0);
        if (amt <= 0) {
          await client.query(
            'DELETE FROM category_budgets WHERE budget_id = $1 AND category_id = $2 AND user_id = $3',
            [budgetId, resolvedCatId, userId]
          );
        } else {
          await client.query(
            `INSERT INTO category_budgets (budget_id, user_id, category_id, allocated_amount)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (budget_id, category_id) DO UPDATE SET
               allocated_amount = EXCLUDED.allocated_amount,
               updated_at = now()`,
            [budgetId, userId, resolvedCatId, amt]
          );
        }
      }
    }
  });

  await onFinancialMutation({ userId, entity: 'budget', action: 'update' });
  return getBudgetForMonth(userId, month);
}

/**
 * Suggest monthly category budgets from:
 * 1) Last 3 months actual spending average, else
 * 2) Onboarding declared expense estimates, else
 * 3) 50/30/20 allocation from monthly income.
 */
export async function suggestBudgetForMonth(userId, requestedMonth) {
  const ctx = getMonthContext(requestedMonth);
  const current = await getBudgetForMonth(userId, ctx.month);
  const currentBySlug = new Map(current.categories.map((c) => [c.slug, c.allocated]));

  const [y, m] = ctx.month.split('-').map(Number);
  const start3mDate = new Date(Date.UTC(y, m - 4, 1));
  const end3mDate = new Date(Date.UTC(y, m - 1, 0));
  const start3m = `${start3mDate.getUTCFullYear()}-${String(start3mDate.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const end3m = `${end3mDate.getUTCFullYear()}-${String(end3mDate.getUTCMonth() + 1).padStart(2, '0')}-${String(end3mDate.getUTCDate()).padStart(2, '0')}`;

  const [histRes, profileRes, incomeRes] = await Promise.all([
    query(
      `SELECT COALESCE(c.slug, 'other_expense') AS slug,
              COUNT(DISTINCT date_trunc('month', t.occurred_on))::int AS active_months,
              COALESCE(SUM(t.amount), 0) AS total_spent
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.excluded = false
         AND t.type = 'expense'
         AND t.occurred_on BETWEEN $2::date AND $3::date
       GROUP BY 1`,
      [userId, start3m, end3m]
    ),
    query('SELECT draft FROM profiles WHERE user_id = $1 LIMIT 1', [userId]),
    query(
      'SELECT amount, frequency FROM income_sources WHERE user_id = $1 AND is_active = true',
      [userId]
    ),
  ]);

  let basis = '50_30_20';
  let basisLabel = '50/30/20 rule from your income';
  const suggestedMap = new Map();

  if (histRes.rows.length > 0) {
    basis = 'history_3m';
    basisLabel = 'Based on your last 3 months actual spending';
    for (const r of histRes.rows) {
      const avg = Number(r.total_spent || 0) / Math.max(1, Number(r.active_months || 1));
      const rounded = Math.max(500, Math.round(avg / 100) * 100);
      suggestedMap.set(r.slug, rounded);
    }
  } else {
    const est = profileRes.rows[0]?.draft?.expenseEstimates || {};
    const estEntries = Object.entries(est).filter(([, val]) => val && !val.na && Number(val.amount) > 0);
    if (estEntries.length > 0) {
      basis = 'onboarding_estimate';
      basisLabel = 'Tailored from your onboarding estimates';
      for (const [slug, val] of estEntries) {
        suggestedMap.set(slug, Math.round(Number(val.amount) / 100) * 100 || Number(val.amount));
      }
    } else {
      const monthlyIncome = roundMoney(
        incomeRes.rows.reduce((sum, r) => sum + toMonthlyAmount(r.amount, r.frequency), 0)
      );
      const baseIncome = monthlyIncome > 0 ? monthlyIncome : 50000;
      const needs = baseIncome * 0.5;
      const wants = baseIncome * 0.3;

      const weights = {
        housing: needs * 0.5,
        groceries: needs * 0.22,
        utilities: needs * 0.12,
        transport: needs * 0.1,
        health: needs * 0.06,
        dining: wants * 0.35,
        shopping: wants * 0.28,
        entertainment: wants * 0.2,
        subscriptions: wants * 0.17,
      };
      for (const [slug, val] of Object.entries(weights)) {
        suggestedMap.set(slug, Math.max(500, Math.round(val / 100) * 100));
      }
    }
  }

  const categories = current.categories.map((c) => {
    const currentAllocated = currentBySlug.get(c.slug) || 0;
    const suggestedAmount = suggestedMap.get(c.slug) || 0;
    return {
      categoryId: c.categoryId,
      slug: c.slug,
      name: c.name,
      icon: c.icon,
      color: c.color,
      currentAllocated,
      suggestedAmount,
    };
  });

  const totalAmount = roundMoney(categories.reduce((s, c) => s + c.suggestedAmount, 0));

  return {
    month: ctx.month,
    basis,
    basisLabel,
    totalAmount,
    currentTotalAmount: current.budget.totalAmount,
    categories: categories.filter((c) => c.suggestedAmount > 0 || c.currentAllocated > 0),
  };
}
