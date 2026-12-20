import { query, withTransaction } from '../db/pool.js';
import { AppError } from '../utils/errors.js';
import { advanceDateByFrequency, formatPgDate, roundMoney, toMonthlyAmount } from '../utils/money.js';
import { formatProfile, formatUser } from './authService.js';
import { formatGoal } from './goalService.js';
import { onFinancialMutation } from './spendingAlerts.js';

function formatIncomeSource(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    type: row.type,
    amount: Number(row.amount),
    frequency: row.frequency,
    monthlyEquivalent: toMonthlyAmount(row.amount, row.frequency),
    isPrimary: row.is_primary,
    nextPayDate: formatPgDate(row.next_pay_date),
    source: row.source,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatRecurringItem(row) {
  return {
    id: row.id,
    userId: row.user_id,
    categoryId: row.category_id,
    categorySlug: row.category_slug || null,
    categoryName: row.category_name || null,
    name: row.name,
    kind: row.kind,
    amount: Number(row.amount),
    frequency: row.frequency,
    monthlyEquivalent: toMonthlyAmount(row.amount, row.frequency),
    nextDueDate: row.next_due_date,
    source: row.source,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatDebt(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    balance: Number(row.balance),
    monthlyPayment: Number(row.monthly_payment),
    interestRate: row.interest_rate !== null ? Number(row.interest_rate) : null,
    dueDay: row.due_day,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProfile(userId) {
  const userRes = await query(
    'SELECT id, email, full_name, created_at FROM users WHERE id = $1 LIMIT 1',
    [userId]
  );
  const profileRes = await query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]);

  if (!userRes.rows[0] || !profileRes.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Profile not found' });
  }

  return {
    user: formatUser(userRes.rows[0]),
    profile: formatProfile(profileRes.rows[0]),
  };
}

export async function updateProfile(userId, payload) {
  return withTransaction(async (client) => {
    if (payload.name !== undefined) {
      await client.query(
        'UPDATE users SET full_name = $1, updated_at = now() WHERE id = $2',
        [payload.name, userId]
      );
    }

    const fieldMap = {
      ageRange: 'age_range',
      employmentStatus: 'employment_status',
      occupation: 'occupation',
      currency: 'currency',
      monthStartDay: 'month_start_day',
      challenges: 'challenges',
      goalsSelected: 'goals_selected',
      currentSavings: 'current_savings',
      analyticsOptIn: 'analytics_opt_in',
      aiMemoryOptIn: 'ai_memory_opt_in',
      hideBalancesOnHome: 'hide_balances_on_home',
      deleteStatementAfterParse: 'delete_statement_after_parse',
      avatarExpression: 'avatar_expression',
      themePreference: 'theme_preference',
      hapticsEnabled: 'haptics_enabled',
      reduceMotion: 'reduce_motion',
      nemoVoiceEnabled: 'nemo_voice_enabled',
    };

    const setClauses = [];
    const values = [];

    for (const [key, column] of Object.entries(fieldMap)) {
      if (payload[key] !== undefined) {
        values.push(payload[key]);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    if (setClauses.length > 0) {
      values.push(userId);
      await client.query(
        `UPDATE profiles SET ${setClauses.join(', ')}, updated_at = now() WHERE user_id = $${values.length}`,
        values
      );
    }

    const userRes = await client.query(
      'SELECT id, email, full_name, created_at FROM users WHERE id = $1 LIMIT 1',
      [userId]
    );
    const profileRes = await client.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [
      userId,
    ]);

    return {
      user: formatUser(userRes.rows[0]),
      profile: formatProfile(profileRes.rows[0]),
    };
  });
}

export async function getFinancialProfile(userId) {
  const [userRes, profileRes, incomeRes, recurringRes, debtRes, goalsRes] = await Promise.all([
    query('SELECT id, email, full_name, created_at FROM users WHERE id = $1 LIMIT 1', [userId]),
    query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]),
    query(
      'SELECT * FROM income_sources WHERE user_id = $1 AND is_active = true ORDER BY is_primary DESC, created_at ASC',
      [userId]
    ),
    query(
      `SELECT ri.*, c.slug AS category_slug, c.name AS category_name
       FROM recurring_items ri
       LEFT JOIN categories c ON c.id = ri.category_id
       WHERE ri.user_id = $1 AND ri.is_active = true
       ORDER BY ri.created_at ASC`,
      [userId]
    ),
    query('SELECT * FROM debts WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
    query('SELECT * FROM goals WHERE user_id = $1 ORDER BY priority ASC, created_at ASC', [userId]),
  ]);

  const user = userRes.rows[0];
  const profile = profileRes.rows[0];
  if (!user || !profile) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Profile not found' });
  }

  const incomeSources = incomeRes.rows.map(formatIncomeSource);
  const recurringItems = recurringRes.rows.map(formatRecurringItem);
  const debts = debtRes.rows.map(formatDebt);
  const goals = goalsRes.rows.map(formatGoal);

  const monthlyIncomeAmount = roundMoney(
    incomeSources.reduce((sum, item) => sum + item.monthlyEquivalent, 0)
  );
  const incomeHasActual =
    incomeSources.length > 0 && incomeSources.every((item) => item.source !== 'onboarding_estimate');

  const monthlyRecurringAmount = roundMoney(
    recurringItems.reduce((sum, item) => sum + item.monthlyEquivalent, 0)
  );
  const recurringHasActual =
    recurringItems.length > 0 &&
    recurringItems.every((item) => item.source !== 'onboarding_estimate');

  const monthlyDebtAmount = roundMoney(
    debts.reduce((sum, item) => sum + Number(item.monthlyPayment || 0), 0)
  );

  const leftoverAmount = roundMoney(
    monthlyIncomeAmount - monthlyRecurringAmount - monthlyDebtAmount
  );

  return {
    personal: {
      name: user.full_name,
      email: user.email,
      ageRange: profile.age_range,
      employmentStatus: profile.employment_status,
      occupation: profile.occupation,
      currency: profile.currency,
      monthStartDay: profile.month_start_day,
      onboardingStatus: profile.onboarding_status,
      onboardingStep: profile.onboarding_step,
      onboardingMode: profile.onboarding_mode,
      privacy: {
        analyticsOptIn: profile.analytics_opt_in,
        aiMemoryOptIn: profile.ai_memory_opt_in,
        hideBalancesOnHome: profile.hide_balances_on_home,
      },
    },
    incomeSources,
    recurringItems,
    debts,
    goals,
    draft: profile.draft || {},
    savings: {
      currentSavings: Number(profile.current_savings ?? 0),
      currency: profile.currency,
    },
    goalsSelected: profile.goals_selected || [],
    challenges: profile.challenges || [],
    computed: {
      monthlyIncome: {
        amount: monthlyIncomeAmount,
        source: incomeHasActual ? 'actual' : 'estimate',
      },
      monthlyCommittedExpenses: {
        amount: monthlyRecurringAmount,
        source: recurringHasActual ? 'actual' : 'estimate',
      },
      monthlyDebtRepayments: {
        amount: monthlyDebtAmount,
        source: debts.length > 0 ? 'actual' : 'estimate',
      },
      leftoverEstimate: {
        amount: leftoverAmount,
        source: 'estimate',
      },
    },
  };
}

// Income Sources CRUD
export async function listIncomeSources(userId, { limit, offset }) {
  const [rowsRes, countRes] = await Promise.all([
    query(
      'SELECT * FROM income_sources WHERE user_id = $1 ORDER BY is_primary DESC, created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset]
    ),
    query('SELECT COUNT(*)::int AS total FROM income_sources WHERE user_id = $1', [userId]),
  ]);

  return {
    items: rowsRes.rows.map(formatIncomeSource),
    total: countRes.rows[0]?.total ?? 0,
  };
}

export async function createIncomeSource(userId, payload) {
  return withTransaction(async (client) => {
    if (payload.isPrimary) {
      await client.query('UPDATE income_sources SET is_primary = false WHERE user_id = $1', [
        userId,
      ]);
    }
    const res = await client.query(
      `INSERT INTO income_sources (user_id, name, type, amount, frequency, is_primary, next_pay_date, source, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        userId,
        payload.name,
        payload.type,
        payload.amount,
        payload.frequency,
        payload.isPrimary,
        payload.nextPayDate ?? null,
        payload.source,
        payload.isActive,
      ]
    );
    return formatIncomeSource(res.rows[0]);
  });
}

export async function updateIncomeSource(userId, id, payload) {
  return withTransaction(async (client) => {
    if (payload.isPrimary) {
      await client.query('UPDATE income_sources SET is_primary = false WHERE user_id = $1', [
        userId,
      ]);
    }

    const fieldMap = {
      name: 'name',
      type: 'type',
      amount: 'amount',
      frequency: 'frequency',
      isPrimary: 'is_primary',
      nextPayDate: 'next_pay_date',
      source: 'source',
      isActive: 'is_active',
    };

    const setClauses = [];
    const values = [];
    for (const [k, col] of Object.entries(fieldMap)) {
      if (payload[k] !== undefined) {
        values.push(payload[k]);
        setClauses.push(`${col} = $${values.length}`);
      }
    }

    values.push(id, userId);
    const res = await client.query(
      `UPDATE income_sources SET ${setClauses.join(', ')}, updated_at = now()
       WHERE id = $${values.length - 1} AND user_id = $${values.length}
       RETURNING *`,
      values
    );

    if (!res.rows[0]) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Income source not found' });
    }
    return formatIncomeSource(res.rows[0]);
  });
}

export async function deleteIncomeSource(userId, id) {
  const res = await query(
    'DELETE FROM income_sources WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Income source not found' });
  }
  await onFinancialMutation({ userId, entity: 'income_source', action: 'delete' });
  return { deleted: true, id };
}

function mapIncomeTypeToCategorySlug(type) {
  if (type === 'salary') return 'salary';
  if (type === 'freelance') return 'freelance';
  if (type === 'business') return 'business';
  if (type === 'investment' || type === 'dividend') return 'investments';
  return 'other_income';
}

export async function markIncomeReceived(userId, id, payload = {}) {
  const result = await withTransaction(async (client) => {
    const srcRes = await client.query(
      'SELECT * FROM income_sources WHERE id = $1 AND user_id = $2 LIMIT 1',
      [id, userId]
    );
    const src = srcRes.rows[0];
    if (!src) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Income source not found' });
    }

    const amount = roundMoney(payload.amount !== undefined ? payload.amount : src.amount);
    if (amount <= 0) {
      throw new AppError({ statusCode: 400, code: 'VALIDATION_ERROR', message: 'Income amount must be greater than 0' });
    }

    const occurredOn = payload.occurredOn || formatPgDate(new Date());
    const catSlug = mapIncomeTypeToCategorySlug(src.type);
    const catRes = await client.query(
      'SELECT id FROM categories WHERE slug = $1 AND (user_id IS NULL OR user_id = $2) ORDER BY user_id NULLS LAST LIMIT 1',
      [catSlug, userId]
    );
    const categoryId = catRes.rows[0]?.id || null;

    const txRes = await client.query(
      `INSERT INTO transactions (user_id, type, amount, category_id, description, merchant, note, occurred_on, source)
       VALUES ($1, 'income', $2, $3, $4, $5, $6, $7, 'manual')
       RETURNING *`,
      [
        userId,
        amount,
        categoryId,
        src.name,
        src.name,
        payload.note || null,
        occurredOn,
      ]
    );

    const nextDate =
      src.frequency === 'one_time'
        ? null
        : advanceDateByFrequency(src.next_pay_date ? formatPgDate(src.next_pay_date) : occurredOn, src.frequency);
    const nextActive = src.frequency === 'one_time' ? false : src.is_active;

    const updRes = await client.query(
      `UPDATE income_sources
       SET next_pay_date = $1, is_active = $2, updated_at = now()
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [nextDate, nextActive, id, userId]
    );

    return {
      incomeSource: formatIncomeSource(updRes.rows[0]),
      transaction: {
        id: txRes.rows[0].id,
        type: 'income',
        amount,
        description: src.name,
        occurredOn,
      },
    };
  });

  await onFinancialMutation({ userId, entity: 'income_source', action: 'mark_received', type: 'income' });
  return result;
}

// Recurring Items CRUD
export async function listRecurringItems(userId, { limit, offset }) {
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT ri.*, c.slug AS category_slug, c.name AS category_name
       FROM recurring_items ri
       LEFT JOIN categories c ON c.id = ri.category_id
       WHERE ri.user_id = $1
       ORDER BY ri.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    ),
    query('SELECT COUNT(*)::int AS total FROM recurring_items WHERE user_id = $1', [userId]),
  ]);

  return {
    items: rowsRes.rows.map(formatRecurringItem),
    total: countRes.rows[0]?.total ?? 0,
  };
}

export async function createRecurringItem(userId, payload) {
  const res = await query(
    `INSERT INTO recurring_items (user_id, category_id, name, kind, amount, frequency, next_due_date, source, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      userId,
      payload.categoryId ?? null,
      payload.name,
      payload.kind,
      payload.amount,
      payload.frequency,
      payload.nextDueDate ?? null,
      payload.source,
      payload.isActive,
    ]
  );
  return formatRecurringItem(res.rows[0]);
}

export async function updateRecurringItem(userId, id, payload) {
  const fieldMap = {
    categoryId: 'category_id',
    name: 'name',
    kind: 'kind',
    amount: 'amount',
    frequency: 'frequency',
    nextDueDate: 'next_due_date',
    source: 'source',
    isActive: 'is_active',
  };

  const setClauses = [];
  const values = [];
  for (const [k, col] of Object.entries(fieldMap)) {
    if (payload[k] !== undefined) {
      values.push(payload[k]);
      setClauses.push(`${col} = $${values.length}`);
    }
  }

  values.push(id, userId);
  const res = await query(
    `UPDATE recurring_items SET ${setClauses.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING *`,
    values
  );

  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Recurring item not found' });
  }
  return formatRecurringItem(res.rows[0]);
}

export async function deleteRecurringItem(userId, id) {
  const res = await query(
    'DELETE FROM recurring_items WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Recurring item not found' });
  }
  return { deleted: true, id };
}

// Debts CRUD
export async function listDebts(userId, { limit, offset }) {
  const [rowsRes, countRes] = await Promise.all([
    query('SELECT * FROM debts WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3', [
      userId,
      limit,
      offset,
    ]),
    query('SELECT COUNT(*)::int AS total FROM debts WHERE user_id = $1', [userId]),
  ]);

  return {
    items: rowsRes.rows.map(formatDebt),
    total: countRes.rows[0]?.total ?? 0,
  };
}

export async function createDebt(userId, payload) {
  const res = await query(
    `INSERT INTO debts (user_id, name, balance, monthly_payment, interest_rate, due_day)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      userId,
      payload.name,
      payload.balance,
      payload.monthlyPayment,
      payload.interestRate ?? null,
      payload.dueDay ?? null,
    ]
  );
  return formatDebt(res.rows[0]);
}

export async function updateDebt(userId, id, payload) {
  const fieldMap = {
    name: 'name',
    balance: 'balance',
    monthlyPayment: 'monthly_payment',
    interestRate: 'interest_rate',
    dueDay: 'due_day',
  };

  const setClauses = [];
  const values = [];
  for (const [k, col] of Object.entries(fieldMap)) {
    if (payload[k] !== undefined) {
      values.push(payload[k]);
      setClauses.push(`${col} = $${values.length}`);
    }
  }

  values.push(id, userId);
  const res = await query(
    `UPDATE debts SET ${setClauses.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING *`,
    values
  );

  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Debt record not found' });
  }
  return formatDebt(res.rows[0]);
}

export async function deleteDebt(userId, id) {
  const res = await query('DELETE FROM debts WHERE id = $1 AND user_id = $2 RETURNING id', [
    id,
    userId,
  ]);
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Debt record not found' });
  }
  return { deleted: true, id };
}

// Onboarding progress & completion
export async function updateOnboardingProgress(userId, payload) {
  const setClauses = [];
  const values = [];

  if (payload.step !== undefined) {
    values.push(payload.step);
    setClauses.push(`onboarding_step = $${values.length}`);
  }
  if (payload.mode !== undefined) {
    values.push(payload.mode);
    setClauses.push(`onboarding_mode = $${values.length}`);
  }
  if (payload.draft !== undefined) {
    values.push(JSON.stringify(payload.draft));
    setClauses.push(`draft = COALESCE(draft, '{}'::jsonb) || $${values.length}::jsonb`);
  }

  const nextStatus = payload.status || 'in_progress';
  values.push(nextStatus);
  setClauses.push(`onboarding_status = $${values.length}`);

  values.push(userId);
  const res = await query(
    `UPDATE profiles SET ${setClauses.join(', ')}, updated_at = now()
     WHERE user_id = $${values.length}
     RETURNING *`,
    values
  );

  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Profile not found' });
  }

  return { profile: formatProfile(res.rows[0]) };
}

const EXPENSE_KEY_TO_SLUG = {
  housing: 'housing',
  groceries: 'groceries',
  transport: 'transport',
  utilities: 'utilities',
  shopping: 'shopping',
  entertainment: 'entertainment',
  subscriptions: 'subscriptions',
  health: 'health',
  other: 'other_expense',
};

const RECURRING_KIND_TO_SLUG = {
  rent: 'housing',
  bill: 'utilities',
  subscription: 'subscriptions',
  emi: 'emi_debt',
  insurance: 'other_expense',
  other: 'other_expense',
};

const FALLBACK_50_30_20_WEIGHTS = {
  housing: 0.25,
  groceries: 0.12,
  utilities: 0.07,
  transport: 0.06,
  dining: 0.1,
  shopping: 0.08,
  entertainment: 0.07,
  subscriptions: 0.05,
};

export async function completeOnboarding(userId, payload = {}) {
  if (payload.profile) {
    await updateProfile(userId, payload.profile);
  }

  const starterBudget = await withTransaction(async (client) => {
    const [profileRes, incomeRes, recurringRes, catRes] = await Promise.all([
      client.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]),
      client.query(
        'SELECT amount, frequency FROM income_sources WHERE user_id = $1 AND is_active = true',
        [userId]
      ),
      client.query(
        'SELECT kind, amount, frequency FROM recurring_items WHERE user_id = $1 AND is_active = true',
        [userId]
      ),
      client.query(
        `SELECT id, slug FROM categories
         WHERE type = 'expense' AND (user_id IS NULL OR user_id = $1)
         ORDER BY user_id NULLS LAST`,
        [userId]
      ),
    ]);

    const profileRow = profileRes.rows[0];
    if (!profileRow) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Profile not found' });
    }

    const draft = profileRow.draft || {};
    const slugToCatId = new Map();
    for (const row of catRes.rows) {
      if (!slugToCatId.has(row.slug)) slugToCatId.set(row.slug, row.id);
    }

    const monthlyIncome = roundMoney(
      incomeRes.rows.reduce((sum, row) => sum + toMonthlyAmount(row.amount, row.frequency), 0)
    );

    const allocationsBySlug = new Map();
    const estimates = payload.expenseEstimates || draft.expenseEstimates || {};
    for (const [key, entry] of Object.entries(estimates)) {
      const slug = EXPENSE_KEY_TO_SLUG[key];
      const val = entry && !entry.na ? Number(entry.amount || 0) : 0;
      if (slug && val > 0) {
        allocationsBySlug.set(slug, roundMoney((allocationsBySlug.get(slug) || 0) + val));
      }
    }

    // Fold active recurring commitments without double-counting subscriptions declared via slider
    let recurringSubsTotal = 0;
    for (const item of recurringRes.rows) {
      const monthly = toMonthlyAmount(item.amount, item.frequency);
      if (monthly <= 0) continue;
      if (item.kind === 'subscription') {
        recurringSubsTotal += monthly;
      } else {
        const slug = RECURRING_KIND_TO_SLUG[item.kind] || 'other_expense';
        allocationsBySlug.set(slug, roundMoney((allocationsBySlug.get(slug) || 0) + monthly));
      }
    }
    if (recurringSubsTotal > 0) {
      const declaredSubs = allocationsBySlug.get('subscriptions') || 0;
      allocationsBySlug.set('subscriptions', roundMoney(Math.max(declaredSubs, recurringSubsTotal)));
    }

    let declaredTotal = Array.from(allocationsBySlug.values()).reduce((s, n) => s + n, 0);
    let strategy = 'declared_expenses';

    // Fallback to 50/30/20 starter budget when no expenses were declared
    if (declaredTotal <= 0 && monthlyIncome > 0) {
      strategy = '50_30_20_fallback';
      for (const [slug, weight] of Object.entries(FALLBACK_50_30_20_WEIGHTS)) {
        const amt = roundMoney(monthlyIncome * weight);
        if (amt > 0) allocationsBySlug.set(slug, amt);
      }
      declaredTotal = roundMoney(
        Array.from(allocationsBySlug.values()).reduce((s, n) => s + n, 0)
      );
    }

    const budgetRes = await client.query(
      `INSERT INTO budgets (user_id, month, total_amount)
       VALUES ($1, date_trunc('month', now())::date, $2)
       ON CONFLICT (user_id, month) DO UPDATE SET
         total_amount = EXCLUDED.total_amount,
         updated_at = now()
       RETURNING id, month, total_amount`,
      [userId, roundMoney(declaredTotal)]
    );

    const budgetRow = budgetRes.rows[0];
    let categoryCount = 0;

    for (const [slug, amount] of allocationsBySlug.entries()) {
      const categoryId = slugToCatId.get(slug);
      if (!categoryId || amount <= 0) continue;
      await client.query(
        `INSERT INTO category_budgets (budget_id, user_id, category_id, allocated_amount)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (budget_id, category_id) DO UPDATE SET
           allocated_amount = EXCLUDED.allocated_amount,
           updated_at = now()`,
        [budgetRow.id, userId, categoryId, roundMoney(amount)]
      );
      categoryCount += 1;
    }

    // Persist major-purchase savings goal if selected and not yet saved
    let nextDraft = draft;
    const majorPurchase = payload.majorPurchase ?? draft.majorPurchase;
    if (
      majorPurchase?.name &&
      Number(majorPurchase.targetAmount) > 0 &&
      !majorPurchase.goalId
    ) {
      const goalInsert = await client.query(
        `INSERT INTO goals (user_id, name, icon, color, target_amount, target_date)
         VALUES ($1, $2, 'sparkles', '#3FA66B', $3, $4)
         RETURNING id`,
        [
          userId,
          String(majorPurchase.name).trim(),
          roundMoney(Number(majorPurchase.targetAmount)),
          majorPurchase.targetDate || null,
        ]
      );
      nextDraft = {
        ...draft,
        majorPurchase: {
          ...majorPurchase,
          goalId: goalInsert.rows[0]?.id || null,
        },
      };
    }

    const mode = payload.mode || profileRow.onboarding_mode || 'manual';
    await client.query(
      `UPDATE profiles
       SET onboarding_status = 'completed',
           onboarding_mode = $1,
           draft = $2::jsonb,
           updated_at = now()
       WHERE user_id = $3`,
      [mode, JSON.stringify(nextDraft), userId]
    );

    return {
      id: budgetRow.id,
      month: budgetRow.month,
      totalAmount: Number(budgetRow.total_amount),
      categoryCount,
      strategy,
    };
  });

  const [profileData, financialProfile] = await Promise.all([
    getProfile(userId),
    getFinancialProfile(userId),
  ]);

  return {
    profile: profileData.profile,
    financialProfile,
    starterBudget,
  };
}
