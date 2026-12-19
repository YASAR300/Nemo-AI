import { z } from 'zod';
import { query } from '../../db/pool.js';
import { formatPgDate, roundMoney, toMonthlyAmount } from '../../utils/money.js';
import { getBudgetForMonth } from '../budgetService.js';
import { getDashboardData } from '../dashboardService.js';
import { listGoals } from '../goalService.js';
import { getFinancialProfile } from '../profileService.js';
import { getTransactionSummary, listTransactions } from '../transactionService.js';

const monthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/)
  .optional();

export const TOOL_STATUS_LABELS = {
  get_financial_summary: 'Checking your monthly cashflow...',
  get_spending_by_category: 'Looking at your category spend...',
  get_transactions: 'Searching your transactions...',
  get_subscriptions: 'Checking your subscriptions...',
  get_budget_status: 'Reviewing your monthly budgets...',
  get_goals: 'Checking your savings goals...',
  get_income_sources: 'Reviewing your income sources...',
  get_commitments: 'Checking recurring bills & EMIs...',
  compare_months: 'Comparing month-to-month numbers...',
  forecast_month_end: 'Projecting your month-end balance...',
  can_i_afford: 'Running affordability check...',
  suggest_savings_amount: 'Calculating realistic savings target...',
};

export const FINANCIAL_TOOLS_DEFINITIONS = [
  {
    name: 'get_financial_summary',
    description:
      'Get income, expenses, upcoming commitments, available balance, safe-to-spend, daily allowance, and savings rate for a month (YYYY-MM).',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'Optional YYYY-MM month, defaults to current month' },
      },
    },
    schema: z.object({ month: monthSchema }),
  },
  {
    name: 'get_spending_by_category',
    description: 'Get total expenses broken down by category for week, month, or 3m.',
    parameters: {
      type: 'object',
      properties: {
        range: { type: 'string', enum: ['week', 'month', '3m'], description: 'Time period' },
      },
    },
    schema: z.object({
      range: z.enum(['week', 'month', '3m']).optional().default('month'),
    }),
  },
  {
    name: 'get_transactions',
    description: 'Query filtered transactions (expense or income) from PostgreSQL.',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['expense', 'income'] },
        categorySlug: { type: 'string' },
        dateFrom: { type: 'string', description: 'YYYY-MM-DD' },
        dateTo: { type: 'string', description: 'YYYY-MM-DD' },
        search: { type: 'string' },
        minAmount: { type: 'number' },
        maxAmount: { type: 'number' },
        limit: { type: 'number' },
      },
    },
    schema: z.object({
      type: z.enum(['expense', 'income']).optional(),
      categorySlug: z.string().max(60).optional(),
      dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      search: z.string().max(80).optional(),
      minAmount: z.coerce.number().min(0).optional(),
      maxAmount: z.coerce.number().min(0).optional(),
      limit: z.coerce.number().int().min(1).max(15).optional().default(10),
    }),
  },
  {
    name: 'get_subscriptions',
    description: 'List active subscriptions and detected recurring subscription charges.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
  {
    name: 'get_budget_status',
    description: 'Get total and per-category budgets, spent, remaining, and exceed predictions for YYYY-MM.',
    parameters: {
      type: 'object',
      properties: { month: { type: 'string', description: 'Optional YYYY-MM month' } },
    },
    schema: z.object({ month: monthSchema }),
  },
  {
    name: 'get_goals',
    description: 'List active and completed savings goals with progress, monthlyNeeded, and onTrack status.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
  {
    name: 'get_income_sources',
    description: 'List expected income sources with frequency, monthly equivalents, and next payday.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
  {
    name: 'get_commitments',
    description: 'List all recurring bills, rent, subscriptions, insurance, and debt EMIs.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
  {
    name: 'compare_months',
    description: 'Compare income, spending, and top category shifts between two YYYY-MM months.',
    parameters: {
      type: 'object',
      properties: {
        monthA: { type: 'string', description: 'Earlier YYYY-MM month' },
        monthB: { type: 'string', description: 'Later YYYY-MM month' },
      },
      required: ['monthA', 'monthB'],
    },
    schema: z.object({
      monthA: z.string().regex(/^\d{4}-\d{2}$/),
      monthB: z.string().regex(/^\d{4}-\d{2}$/),
    }),
  },
  {
    name: 'forecast_month_end',
    description: 'Forecast month-end spend and leftover balance using current daily spending pace.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
  {
    name: 'can_i_afford',
    description: 'Run deterministic affordability check against safe-to-spend for a given purchase amount and description.',
    parameters: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Purchase amount' },
        description: { type: 'string', description: 'What the user wants to buy' },
      },
      required: ['amount'],
    },
    schema: z.object({
      amount: z.coerce.number().positive(),
      description: z.string().max(160).optional().default('this purchase'),
    }),
  },
  {
    name: 'suggest_savings_amount',
    description: 'Calculate a realistic monthly savings target based on income, expenses, commitments, and goals.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
  },
];

const TOOL_MAP = new Map(FINANCIAL_TOOLS_DEFINITIONS.map((t) => [t.name, t]));

/**
 * Execute a validated read-only financial SQL tool scoped strictly to userId,
 * returning compact JSON data plus optional rich UI card blocks for the chat message.
 */
export async function executeFinancialTool(userId, toolName, rawArgs = {}) {
  const def = TOOL_MAP.get(toolName);
  if (!def) {
    return { data: { error: `Unknown tool ${toolName}` }, block: null };
  }

  const parsedArgs = def.schema.safeParse(rawArgs || {});
  if (!parsedArgs.success) {
    return {
      data: { error: 'Invalid tool arguments', details: parsedArgs.error.flatten() },
      block: null,
    };
  }
  const args = parsedArgs.data;

  switch (toolName) {
    case 'get_financial_summary': {
      const dash = await getDashboardData(userId, args.month);
      return {
        data: {
          month: dash.month,
          currency: dash.currency,
          hasAnyData: dash.hasAnyData,
          hasTransactions: dash.hasTransactions,
          daysElapsed: dash.daysElapsed,
          daysLeft: dash.daysLeft,
          income: dash.income,
          expenses: dash.expenses,
          availableBalance: dash.availableBalance,
          safeToSpend: dash.safeToSpend,
          safeToSpendPerDay: dash.safeToSpendPerDay,
          savingsTarget: dash.savingsTarget,
          savings: dash.savings,
        },
        block: null,
      };
    }

    case 'get_spending_by_category': {
      const summary = await getTransactionSummary(userId, { range: args.range, type: 'expense' });
      const top = summary.byCategory.slice(0, 6);
      const block =
        top.length > 0
          ? {
              type: 'category_chart',
              title: `Spending (${summary.range})`,
              total: summary.totalExpense,
              categories: top.map((c) => ({
                slug: c.slug,
                name: c.name,
                color: c.color,
                amount: c.amount,
                share: c.share,
              })),
            }
          : null;
      return {
        data: {
          range: summary.range,
          dateFrom: summary.dateFrom,
          dateTo: summary.dateTo,
          totalExpense: summary.totalExpense,
          basis: 'actual',
          categories: top,
        },
        block,
      };
    }

    case 'get_transactions': {
      const res = await listTransactions(userId, args);
      return {
        data: {
          totalCount: res.totalCount,
          returned: res.items.length,
          basis: 'actual',
          items: res.items.map((t) => ({
            id: t.id,
            type: t.type,
            amount: t.amount,
            category: t.categoryName,
            categorySlug: t.categorySlug,
            description: t.merchant || t.description,
            occurredOn: t.occurredOn,
            source: t.source,
          })),
        },
        block: null,
      };
    }

    case 'get_subscriptions': {
      const [recRes, txSubRes] = await Promise.all([
        query(
          `SELECT id, name, amount, frequency, next_due_date, source
           FROM recurring_items
           WHERE user_id = $1
             AND is_active = true
             AND (
               kind = 'subscription'
               OR name ~* '(netflix|spotify|prime|youtube|hotstar|icloud|chatgpt|apple|google one|gym|membership|subscription|ott)'
             )
           ORDER BY amount DESC`,
          [userId]
        ),
        query(
          `SELECT t.merchant, t.description, t.amount, to_char(t.occurred_on, 'YYYY-MM-DD') AS occurred_on
           FROM transactions t
           JOIN categories c ON c.id = t.category_id
           WHERE t.user_id = $1 AND t.excluded = false AND c.slug = 'subscriptions'
           ORDER BY t.occurred_on DESC
           LIMIT 12`,
          [userId]
        ),
      ]);

      const declared = recRes.rows.map((r) => ({
        name: r.name,
        amount: roundMoney(r.amount),
        monthlyEquivalent: toMonthlyAmount(r.amount, r.frequency),
        frequency: r.frequency,
        nextDueDate: formatPgDate(r.next_due_date),
        basis: r.source === 'statement' ? 'actual' : 'estimate',
      }));

      return {
        data: {
          declaredCount: declared.length,
          declaredMonthlyTotal: roundMoney(declared.reduce((s, d) => s + d.monthlyEquivalent, 0)),
          declared,
          recentSubscriptionCharges: txSubRes.rows.map((r) => ({
            name: r.merchant || r.description,
            amount: roundMoney(r.amount),
            occurredOn: r.occurred_on,
            basis: 'actual',
          })),
        },
        block: null,
      };
    }

    case 'get_budget_status': {
      const b = await getBudgetForMonth(userId, args.month);
      const relevant = b.categories.filter((c) => c.allocated > 0 || c.spent > 0).slice(0, 8);
      const block =
        relevant.length > 0 || b.budget.totalAmount > 0
          ? {
              type: 'budget_status',
              month: b.month,
              totalAmount: b.budget.totalAmount,
              totalSpent: b.budget.totalSpent,
              remaining: b.budget.remaining,
              pctUsed: b.budget.pctUsed,
              categories: relevant.slice(0, 4).map((c) => ({
                slug: c.slug,
                name: c.name,
                color: c.color,
                allocated: c.allocated,
                spent: c.spent,
                pctUsed: c.pctUsed,
                status: c.status,
                willExceedDayLabel: c.willExceedDayLabel,
              })),
            }
          : null;
      return {
        data: {
          month: b.month,
          budget: b.budget,
          categories: relevant,
        },
        block,
      };
    }

    case 'get_goals': {
      const res = await listGoals(userId, { limit: 10, offset: 0 });
      const block =
        res.items.length > 0
          ? {
              type: 'goal_progress',
              goals: res.items.slice(0, 4).map((g) => ({
                id: g.id,
                name: g.name,
                icon: g.icon,
                color: g.color,
                currentAmount: g.currentAmount,
                targetAmount: g.targetAmount,
                progress: g.progress,
                monthlyNeeded: g.monthlyNeeded,
                onTrack: g.onTrack,
                status: g.status,
              })),
            }
          : null;
      return {
        data: {
          total: res.total,
          goals: res.items,
        },
        block,
      };
    }

    case 'get_income_sources': {
      const fp = await getFinancialProfile(userId);
      return {
        data: {
          monthlyIncomeComputed: fp.computed.monthlyIncome,
          sources: fp.incomeSources.slice(0, 10),
        },
        block: null,
      };
    }

    case 'get_commitments': {
      const fp = await getFinancialProfile(userId);
      return {
        data: {
          monthlyRecurringTotal: fp.computed.monthlyCommittedExpenses,
          monthlyDebtTotal: fp.computed.monthlyDebtRepayments,
          recurringItems: fp.recurringItems.slice(0, 15),
          debts: fp.debts.slice(0, 10),
        },
        block: null,
      };
    }

    case 'compare_months': {
      const [a, b] = await Promise.all([
        getDashboardData(userId, args.monthA),
        getDashboardData(userId, args.monthB),
      ]);
      const catA = new Map(a.categoryBreakdown.map((c) => [c.slug, c]));
      const catB = new Map(b.categoryBreakdown.map((c) => [c.slug, c]));
      const allSlugs = new Set([...catA.keys(), ...catB.keys()]);
      const diffs = [];
      for (const slug of allSlugs) {
        const ca = catA.get(slug);
        const cb = catB.get(slug);
        const amtA = ca?.amount || 0;
        const amtB = cb?.amount || 0;
        diffs.push({
          slug,
          name: cb?.name || ca?.name || slug,
          monthAAmount: amtA,
          monthBAmount: amtB,
          delta: roundMoney(amtB - amtA),
        });
      }
      diffs.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
      return {
        data: {
          monthA: {
            month: a.month,
            incomeReceived: a.income.received.amount,
            spent: a.expenses.spent.amount,
          },
          monthB: {
            month: b.month,
            incomeReceived: b.income.received.amount,
            spent: b.expenses.spent.amount,
          },
          spendDelta: roundMoney(b.expenses.spent.amount - a.expenses.spent.amount),
          topCategoryMovers: diffs.slice(0, 5),
        },
        block: null,
      };
    }

    case 'forecast_month_end': {
      const [dash, budget] = await Promise.all([
        getDashboardData(userId),
        getBudgetForMonth(userId),
      ]);
      const effectiveIncome =
        dash.income.received.amount > 0 ? dash.income.received.amount : dash.income.expected.amount;
      const projectedSpend = budget.budget.projectedTotalSpend;
      const projectedCommitted = dash.expenses.upcomingCommitted.amount;
      const projectedLeftover = roundMoney(effectiveIncome - projectedSpend - projectedCommitted);

      return {
        data: {
          month: dash.month,
          daysElapsed: dash.daysElapsed,
          daysLeft: dash.daysLeft,
          effectiveIncome: {
            amount: effectiveIncome,
            basis: dash.income.received.amount > 0 ? 'actual' : 'estimate',
          },
          spentSoFar: dash.expenses.spent,
          upcomingCommitted: dash.expenses.upcomingCommitted,
          projectedTotalSpend: { amount: projectedSpend, basis: 'estimate' },
          projectedMonthEndLeftover: { amount: projectedLeftover, basis: 'estimate' },
          atRiskCategories: budget.categories
            .filter((c) => c.willExceedOn || c.status === 'over')
            .slice(0, 5)
            .map((c) => ({
              name: c.name,
              allocated: c.allocated,
              spent: c.spent,
              projectedSpend: c.projectedSpend,
              willExceedOn: c.willExceedOn,
            })),
        },
        block: null,
      };
    }

    case 'can_i_afford': {
      const dash = await getDashboardData(userId);
      const safe = Number(dash.safeToSpend.amount || 0);
      const cost = roundMoney(args.amount);
      const afterPurchase = roundMoney(safe - cost);
      const hasIncome =
        dash.income.received.amount > 0 || dash.income.expected.amount > 0;

      let verdict = 'yes';
      let reason = `Leaves ${roundMoney(afterPurchase)} safely spendable for the rest of ${dash.month}.`;
      if (!hasIncome) {
        verdict = 'unknown';
        reason = 'Income details are missing, so Nemo cannot verify safe-to-spend yet.';
      } else if (afterPurchase < 0) {
        verdict = 'no';
        reason = `Exceeds your safe-to-spend (${roundMoney(safe)}) by ${roundMoney(Math.abs(afterPurchase))}.`;
      } else if (safe > 0 && cost / safe > 0.5) {
        verdict = 'caution';
        reason = `Uses ${Math.round((cost / safe) * 100)}% of your remaining safe-to-spend room (${roundMoney(safe)}).`;
      }

      const block = hasIncome
        ? {
            type: 'affordability_verdict',
            description: args.description,
            amount: cost,
            verdict,
            safeBefore: safe,
            safeAfter: afterPurchase,
            daysLeft: dash.daysLeft,
            basis: dash.safeToSpend.basis,
          }
        : null;

      return {
        data: {
          hasIncome,
          description: args.description,
          purchaseAmount: cost,
          safeToSpendBefore: dash.safeToSpend,
          safeToSpendAfter: afterPurchase,
          safeToSpendPerDayAfter:
            dash.daysLeft > 0 ? roundMoney(Math.max(0, afterPurchase) / dash.daysLeft) : Math.max(0, afterPurchase),
          daysLeft: dash.daysLeft,
          verdict,
          reason,
        },
        block,
      };
    }

    case 'suggest_savings_amount': {
      const [dash, goalsRes] = await Promise.all([
        getDashboardData(userId),
        listGoals(userId, { limit: 10, offset: 0 }),
      ]);
      const effectiveIncome =
        dash.income.received.amount > 0 ? dash.income.received.amount : dash.income.expected.amount;
      const committed = dash.expenses.upcomingCommitted.amount;
      const spent = dash.expenses.spent.amount;
      const headroom = Math.max(0, roundMoney(effectiveIncome - spent - committed));
      const goalsNeededSum = roundMoney(
        goalsRes.items
          .filter((g) => g.status === 'active' && g.monthlyNeeded > 0)
          .reduce((s, g) => s + g.monthlyNeeded, 0)
      );
      const rule20 = effectiveIncome > 0 ? roundMoney(effectiveIncome * 0.2) : 0;
      const recommended =
        effectiveIncome > 0
          ? roundMoney(Math.min(headroom, Math.max(rule20, goalsNeededSum || rule20)))
          : 0;

      return {
        data: {
          hasIncome: effectiveIncome > 0,
          effectiveIncome: {
            amount: effectiveIncome,
            basis: dash.income.received.amount > 0 ? 'actual' : 'estimate',
          },
          monthlyCommitted: dash.expenses.upcomingCommitted,
          spentThisMonth: dash.expenses.spent,
          remainingHeadroom: headroom,
          rule20PercentTarget: rule20,
          goalsMonthlyNeededTotal: goalsNeededSum,
          recommendedMonthlySavings: recommended,
          currentSavingsBalance: dash.savings.currentSavings,
        },
        block: null,
      };
    }

    default:
      return { data: { error: 'Unhandled tool' }, block: null };
  }
}
