import { query, withTransaction } from '../db/pool.js';
import { AppError } from '../utils/errors.js';
import { advanceDateByFrequency, formatPgDate, roundMoney } from '../utils/money.js';
import { onFinancialMutation } from './spendingAlerts.js';

function encodeCursor(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function mapSlugToRecurringKind(slug) {
  if (slug === 'housing') return 'rent';
  if (slug === 'subscriptions') return 'subscription';
  if (slug === 'utilities') return 'bill';
  if (slug === 'emi_debt') return 'emi';
  return 'other';
}

function formatTransaction(row) {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    amount: roundMoney(row.amount),
    categoryId: row.category_id,
    categorySlug:
      row.category_slug || (row.type === 'income' ? 'other_income' : 'other_expense'),
    categoryName:
      row.category_name || (row.type === 'income' ? 'Other Income' : 'Other Expense'),
    categoryIcon: row.category_icon || 'circle-ellipsis',
    categoryColor: row.category_color || '#64748B',
    description: row.description || '',
    merchant: row.merchant || row.description || '',
    note: row.note || '',
    occurredOn: formatPgDate(row.occurred_on),
    source: row.source,
    statementId: row.statement_id || null,
    recurringItemId: row.recurring_item_id || null,
    excluded: Boolean(row.excluded),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function resolveCategoryId(userId, { categoryId, categorySlug, type }) {
  if (categoryId) {
    const res = await query(
      'SELECT id FROM categories WHERE id = $1 AND (user_id IS NULL OR user_id = $2) LIMIT 1',
      [categoryId, userId]
    );
    if (res.rows[0]) return res.rows[0].id;
  }

  const slug = categorySlug || (type === 'income' ? 'other_income' : 'other_expense');
  const res = await query(
    `SELECT id FROM categories
     WHERE slug = $1 AND (user_id IS NULL OR user_id = $2)
     ORDER BY user_id NULLS LAST
     LIMIT 1`,
    [slug, userId]
  );
  if (res.rows[0]) return res.rows[0].id;

  const fallbackSlug = type === 'income' ? 'other_income' : 'other_expense';
  const fb = await query(
    'SELECT id FROM categories WHERE slug = $1 AND user_id IS NULL LIMIT 1',
    [fallbackSlug]
  );
  return fb.rows[0]?.id || null;
}

function buildFilterSql(userId, filters) {
  const clauses = ['t.user_id = $1'];
  const params = [userId];

  if (!filters.includeExcluded) {
    clauses.push('t.excluded = false');
  }
  if (filters.type) {
    params.push(filters.type);
    clauses.push(`t.type = $${params.length}`);
  }
  if (filters.categoryId) {
    params.push(filters.categoryId);
    clauses.push(`t.category_id = $${params.length}`);
  }
  if (filters.categorySlug) {
    params.push(filters.categorySlug);
    clauses.push(`c.slug = $${params.length}`);
  }
  if (filters.dateFrom) {
    params.push(filters.dateFrom);
    clauses.push(`t.occurred_on >= $${params.length}::date`);
  }
  if (filters.dateTo) {
    params.push(filters.dateTo);
    clauses.push(`t.occurred_on <= $${params.length}::date`);
  }
  if (filters.minAmount !== undefined) {
    params.push(filters.minAmount);
    clauses.push(`t.amount >= $${params.length}`);
  }
  if (filters.maxAmount !== undefined) {
    params.push(filters.maxAmount);
    clauses.push(`t.amount <= $${params.length}`);
  }
  if (filters.source) {
    params.push(filters.source);
    clauses.push(`t.source = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const p = params.length;
    clauses.push(
      `(COALESCE(t.description, '') ILIKE $${p} OR COALESCE(t.merchant, '') ILIKE $${p} OR COALESCE(t.note, '') ILIKE $${p} OR COALESCE(c.name, '') ILIKE $${p})`
    );
  }

  return { clauses, params };
}

/**
 * List transactions with cursor pagination, filters, search, amount range, and sort.
 */
export async function listTransactions(userId, filters) {
  const { clauses, params } = buildFilterSql(userId, filters);
  const sort = filters.sort || 'date_desc';
  const limit = Math.min(Math.max(Number(filters.limit || 25), 1), 100);
  const cursorObj = decodeCursor(filters.cursor);

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${clauses.join(' AND ')}`,
    params
  );

  const pageClauses = [...clauses];
  const pageParams = [...params];

  if (cursorObj) {
    if (sort === 'date_desc' && cursorObj.d && cursorObj.c && cursorObj.id) {
      pageParams.push(cursorObj.d, cursorObj.c, cursorObj.id);
      const p1 = pageParams.length - 2;
      const p2 = pageParams.length - 1;
      const p3 = pageParams.length;
      pageClauses.push(
        `(t.occurred_on < $${p1}::date OR (t.occurred_on = $${p1}::date AND (t.created_at < $${p2}::timestamptz OR (t.created_at = $${p2}::timestamptz AND t.id < $${p3}::uuid))))`
      );
    } else if (sort === 'date_asc' && cursorObj.d && cursorObj.c && cursorObj.id) {
      pageParams.push(cursorObj.d, cursorObj.c, cursorObj.id);
      const p1 = pageParams.length - 2;
      const p2 = pageParams.length - 1;
      const p3 = pageParams.length;
      pageClauses.push(
        `(t.occurred_on > $${p1}::date OR (t.occurred_on = $${p1}::date AND (t.created_at > $${p2}::timestamptz OR (t.created_at = $${p2}::timestamptz AND t.id > $${p3}::uuid))))`
      );
    } else if (sort === 'amount_desc' && cursorObj.a !== undefined && cursorObj.id) {
      pageParams.push(cursorObj.a, cursorObj.id);
      const p1 = pageParams.length - 1;
      const p2 = pageParams.length;
      pageClauses.push(`(t.amount < $${p1} OR (t.amount = $${p1} AND t.id < $${p2}::uuid))`);
    } else if (sort === 'amount_asc' && cursorObj.a !== undefined && cursorObj.id) {
      pageParams.push(cursorObj.a, cursorObj.id);
      const p1 = pageParams.length - 1;
      const p2 = pageParams.length;
      pageClauses.push(`(t.amount > $${p1} OR (t.amount = $${p1} AND t.id > $${p2}::uuid))`);
    }
  }

  let orderBy = 't.occurred_on DESC, t.created_at DESC, t.id DESC';
  if (sort === 'date_asc') orderBy = 't.occurred_on ASC, t.created_at ASC, t.id ASC';
  if (sort === 'amount_desc') orderBy = 't.amount DESC, t.id DESC';
  if (sort === 'amount_asc') orderBy = 't.amount ASC, t.id ASC';

  pageParams.push(limit + 1);
  const rowsRes = await query(
    `SELECT t.*,
            c.slug AS category_slug,
            c.name AS category_name,
            c.icon AS category_icon,
            c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${pageClauses.join(' AND ')}
     ORDER BY ${orderBy}
     LIMIT $${pageParams.length}`,
    pageParams
  );

  const hasMore = rowsRes.rows.length > limit;
  const slice = hasMore ? rowsRes.rows.slice(0, limit) : rowsRes.rows;
  const last = slice[slice.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          d: formatPgDate(last.occurred_on),
          c: new Date(last.created_at).toISOString(),
          a: Number(last.amount),
          id: last.id,
        })
      : null;

  return {
    items: slice.map(formatTransaction),
    nextCursor,
    hasMore,
    totalCount: countRes.rows[0]?.total ?? 0,
  };
}

function resolveRangeBounds({ range = 'month', dateFrom, dateTo }) {
  const now = new Date();
  const todayStr = formatPgDate(now);

  if (range === 'custom' && dateFrom && dateTo) {
    return { dateFrom, dateTo };
  }
  if (range === 'week') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { dateFrom: formatPgDate(start), dateTo: todayStr };
  }
  if (range === '3m') {
    const start = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 2, 1));
    return { dateFrom: formatPgDate(start), dateTo: todayStr };
  }
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const daysInMonth = new Date(Date.UTC(yyyy, now.getMonth() + 1, 0)).getUTCDate();
  return {
    dateFrom: `${yyyy}-${mm}-01`,
    dateTo: `${yyyy}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

/**
 * Aggregated totals, category breakdown, and daily totals for a selected period.
 */
export async function getTransactionSummary(userId, queryParams) {
  const bounds = resolveRangeBounds(queryParams);
  const typeFilter = queryParams.type || null;

  const [totalsRes, byCategoryRes, byDayRes] = await Promise.all([
    query(
      `SELECT type, COALESCE(SUM(amount), 0) AS total, COUNT(*)::int AS count
       FROM transactions
       WHERE user_id = $1 AND excluded = false AND occurred_on BETWEEN $2::date AND $3::date
       GROUP BY type`,
      [userId, bounds.dateFrom, bounds.dateTo]
    ),
    query(
      `SELECT c.id AS category_id,
              COALESCE(c.slug, CASE WHEN t.type = 'income' THEN 'other_income' ELSE 'other_expense' END) AS slug,
              COALESCE(c.name, CASE WHEN t.type = 'income' THEN 'Other Income' ELSE 'Other Expense' END) AS name,
              COALESCE(c.icon, 'circle-ellipsis') AS icon,
              COALESCE(c.color, '#64748B') AS color,
              t.type,
              COALESCE(SUM(t.amount), 0) AS total,
              COUNT(*)::int AS count
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.excluded = false
         AND t.occurred_on BETWEEN $2::date AND $3::date
         ${typeFilter ? 'AND t.type = $4' : ''}
       GROUP BY c.id, c.slug, c.name, c.icon, c.color, t.type
       ORDER BY total DESC`,
      typeFilter ? [userId, bounds.dateFrom, bounds.dateTo, typeFilter] : [userId, bounds.dateFrom, bounds.dateTo]
    ),
    query(
      `SELECT to_char(occurred_on, 'YYYY-MM-DD') AS day,
              COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
              COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
              COUNT(*)::int AS count
       FROM transactions
       WHERE user_id = $1 AND excluded = false AND occurred_on BETWEEN $2::date AND $3::date
       GROUP BY occurred_on
       ORDER BY occurred_on DESC`,
      [userId, bounds.dateFrom, bounds.dateTo]
    ),
  ]);

  let totalExpense = 0;
  let totalIncome = 0;
  let transactionCount = 0;
  for (const r of totalsRes.rows) {
    transactionCount += Number(r.count || 0);
    if (r.type === 'expense') totalExpense = roundMoney(r.total);
    if (r.type === 'income') totalIncome = roundMoney(r.total);
  }

  const activeDenom =
    typeFilter === 'income'
      ? totalIncome
      : typeFilter === 'expense'
        ? totalExpense
        : totalExpense || totalIncome || 1;

  const byCategory = byCategoryRes.rows.map((r) => {
    const amount = roundMoney(r.total);
    return {
      categoryId: r.category_id,
      slug: r.slug,
      name: r.name,
      icon: r.icon,
      color: r.color,
      type: r.type,
      amount,
      count: Number(r.count || 0),
      share: activeDenom > 0 ? Math.round((amount / activeDenom) * 1000) / 10 : 0,
    };
  });

  const byDay = byDayRes.rows.map((r) => ({
    day: r.day,
    expense: roundMoney(r.expense),
    income: roundMoney(r.income),
    count: Number(r.count || 0),
  }));

  return {
    range: queryParams.range || 'month',
    dateFrom: bounds.dateFrom,
    dateTo: bounds.dateTo,
    totalExpense,
    totalIncome,
    netCashflow: roundMoney(totalIncome - totalExpense),
    transactionCount,
    byCategory,
    byDay,
  };
}

/**
 * Create a manual transaction (and optionally a linked recurring_item when repeats = true).
 */
export async function createTransaction(userId, payload) {
  const categoryId = await resolveCategoryId(userId, {
    categoryId: payload.categoryId,
    categorySlug: payload.categorySlug,
    type: payload.type,
  });

  const occurredOn = payload.occurredOn || formatPgDate(new Date());
  const merchant = payload.merchant || payload.description || null;
  const description = payload.description || payload.merchant || null;

  const created = await withTransaction(async (client) => {
    let recurringItem = null;
    if (payload.repeats && payload.type === 'expense') {
      const freq = payload.repeatFrequency || 'monthly';
      const nextDueDate = advanceDateByFrequency(occurredOn, freq);
      const recRes = await client.query(
        `INSERT INTO recurring_items (user_id, category_id, name, kind, amount, frequency, next_due_date, source, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', true)
         RETURNING *`,
        [
          userId,
          categoryId,
          description || merchant || 'Recurring expense',
          mapSlugToRecurringKind(payload.categorySlug),
          payload.amount,
          freq,
          nextDueDate,
        ]
      );
      recurringItem = recRes.rows[0] || null;
    }

    const txRes = await client.query(
      `INSERT INTO transactions (
        user_id, type, amount, category_id, description, merchant, note, occurred_on, source, recurring_item_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'manual', $9)
      RETURNING *`,
      [
        userId,
        payload.type,
        payload.amount,
        categoryId,
        description,
        merchant,
        payload.note || null,
        occurredOn,
        recurringItem?.id || null,
      ]
    );

    const joined = await client.query(
      `SELECT t.*,
              c.slug AS category_slug,
              c.name AS category_name,
              c.icon AS category_icon,
              c.color AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.id = $1`,
      [txRes.rows[0].id]
    );

    return {
      item: formatTransaction(joined.rows[0]),
      recurringItem,
    };
  });

  const { budgetAlert } = await onFinancialMutation({
    userId,
    entity: 'transaction',
    action: 'create',
    type: created.item.type,
    categoryId: created.item.categoryId,
    occurredOn: created.item.occurredOn,
  });

  return {
    item: created.item,
    recurringItem: created.recurringItem,
    alert: budgetAlert,
  };
}

/**
 * Update an existing transaction owned by the authenticated user.
 */
export async function updateTransaction(userId, id, payload) {
  const existingRes = await query('SELECT * FROM transactions WHERE id = $1 AND user_id = $2 LIMIT 1', [
    id,
    userId,
  ]);
  const existing = existingRes.rows[0];
  if (!existing) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Transaction not found' });
  }

  let nextCategoryId = payload.categoryId !== undefined ? payload.categoryId : existing.category_id;
  if (payload.categoryId !== undefined || payload.categorySlug !== undefined) {
    nextCategoryId = await resolveCategoryId(userId, {
      categoryId: payload.categoryId,
      categorySlug: payload.categorySlug,
      type: payload.type || existing.type,
    });
  }

  const nextType = payload.type || existing.type;
  const nextAmount = payload.amount !== undefined ? payload.amount : existing.amount;
  const nextDescription =
    payload.description !== undefined ? payload.description : existing.description;
  const nextMerchant =
    payload.merchant !== undefined
      ? payload.merchant
      : payload.description !== undefined
        ? payload.description
        : existing.merchant;
  const nextNote = payload.note !== undefined ? payload.note : existing.note;
  const nextDate = payload.occurredOn !== undefined ? payload.occurredOn : existing.occurred_on;
  const nextExcluded = payload.excluded !== undefined ? payload.excluded : existing.excluded;

  const res = await query(
    `UPDATE transactions
     SET type = $1,
         amount = $2,
         category_id = $3,
         description = $4,
         merchant = $5,
         note = $6,
         occurred_on = $7,
         excluded = $8,
         updated_at = now()
     WHERE id = $9 AND user_id = $10
     RETURNING id`,
    [
      nextType,
      nextAmount,
      nextCategoryId,
      nextDescription,
      nextMerchant,
      nextNote,
      nextDate,
      nextExcluded,
      id,
      userId,
    ]
  );

  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Transaction not found' });
  }

  const joined = await query(
    `SELECT t.*,
            c.slug AS category_slug,
            c.name AS category_name,
            c.icon AS category_icon,
            c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.id = $1`,
    [id]
  );

  const item = formatTransaction(joined.rows[0]);
  const { budgetAlert } = await onFinancialMutation({
    userId,
    entity: 'transaction',
    action: 'update',
    type: item.type,
    categoryId: item.categoryId,
    occurredOn: item.occurredOn,
  });

  return { item, alert: budgetAlert };
}

/**
 * Delete a transaction owned by the authenticated user.
 */
export async function deleteTransaction(userId, id) {
  const res = await query(
    'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id, type, category_id, occurred_on',
    [id, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Transaction not found' });
  }
  await onFinancialMutation({ userId, entity: 'transaction', action: 'delete' });
  return { deleted: true, id };
}
