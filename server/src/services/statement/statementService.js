import { query, withTransaction } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { roundMoney, toMonthlyAmount } from '../../utils/money.js';
import {
  deleteTempPdf,
  isPdfMagicBytes,
  readTempPdf,
  runStatementExtractionJob,
  saveTempPdf,
} from './pipeline.js';
import { computeExternalHash } from './parsers.js';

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

function formatStatement(row) {
  return {
    id: row.id,
    userId: row.user_id,
    fileName: row.file_name,
    fileSize: row.file_size,
    bankName: row.bank_name,
    accountLast4: row.account_last4,
    periodStart: formatPgDate(row.period_start),
    periodEnd: formatPgDate(row.period_end),
    pageCount: row.page_count,
    openingBalance: row.opening_balance !== null ? Number(row.opening_balance) : null,
    closingBalance: row.closing_balance !== null ? Number(row.closing_balance) : null,
    status: row.status,
    stage: row.stage,
    errorCode: row.error_code || null,
    errorMessage: row.error_message || null,
    summary: row.summary || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatStagedTx(row) {
  return {
    id: row.id,
    statementId: row.statement_id,
    type: row.type,
    direction: row.direction || (row.type === 'income' ? 'credit' : 'debit'),
    amount: Number(row.amount),
    categoryId: row.category_id,
    categorySlug: row.category_slug || (row.type === 'income' ? 'other_income' : 'other_expense'),
    categoryName: row.category_name || (row.type === 'income' ? 'Other Income' : 'Other Expense'),
    categoryIcon: row.category_icon || 'circle-ellipsis',
    categoryColor: row.category_color || '#64748B',
    description: row.description || '',
    merchant: row.merchant || '',
    occurredOn: formatPgDate(row.occurred_on) || '',
    runningBalance: row.running_balance !== null ? Number(row.running_balance) : null,
    confidence: row.confidence !== null ? Number(row.confidence) : 1,
    needsReview: Boolean(row.needs_review),
    isRecurring: Boolean(row.is_recurring),
    selected: Boolean(row.selected),
    confirmed: Boolean(row.confirmed),
    createdAt: row.created_at,
  };
}

async function assertStatementOwnership(userId, statementId, client = null) {
  const exec = client ? client.query.bind(client) : query;
  const res = await exec('SELECT * FROM statements WHERE id = $1 AND user_id = $2 LIMIT 1', [
    statementId,
    userId,
  ]);
  if (!res.rows[0]) {
    throw new AppError({
      statusCode: 404,
      code: 'STATEMENT_NOT_FOUND',
      message: 'Statement not found.',
    });
  }
  return res.rows[0];
}

async function computeOnboardingConflicts(userId, summary) {
  if (!summary || typeof summary !== 'object') return [];

  const [incomeRes, recurringRes, profileRes] = await Promise.all([
    query('SELECT id, name, amount, frequency, is_primary FROM income_sources WHERE user_id = $1 AND is_active = true', [
      userId,
    ]),
    query(
      `SELECT r.id, r.name, r.kind, r.amount, r.frequency, c.slug AS category_slug
       FROM recurring_items r
       LEFT JOIN categories c ON c.id = r.category_id
       WHERE r.user_id = $1 AND r.is_active = true`,
      [userId]
    ),
    query('SELECT draft FROM profiles WHERE user_id = $1 LIMIT 1', [userId]),
  ]);

  const conflicts = [];
  const categoryAverages = summary.categoryAverages || {};

  // 1. Income conflict check
  const declaredIncomeMonthly = incomeRes.rows.reduce(
    (acc, r) => acc + toMonthlyAmount(r.amount, r.frequency),
    0
  );
  const statementIncome = Number(summary.monthlyIncomeAverage || 0);
  if (declaredIncomeMonthly > 0 && statementIncome > 0) {
    const diff = Math.abs(statementIncome - declaredIncomeMonthly);
    if (diff >= 1000 && diff / declaredIncomeMonthly >= 0.12) {
      conflicts.push({
        id: 'income_total',
        key: 'income',
        label: 'Monthly income',
        categorySlug: 'salary',
        sourceType: 'income',
        targetId: incomeRes.rows.find((r) => r.is_primary)?.id || incomeRes.rows[0]?.id || null,
        onboardingValue: roundMoney(declaredIncomeMonthly),
        statementValue: roundMoney(statementIncome),
      });
    }
  }

  // 2. Rent / housing conflict check
  const rentItem = recurringRes.rows.find((r) => r.kind === 'rent' || r.category_slug === 'housing');
  const draftExpenses = profileRes.rows[0]?.draft?.expenseEstimates || {};
  const declaredHousing = rentItem
    ? toMonthlyAmount(rentItem.amount, rentItem.frequency)
    : Number(draftExpenses.housing?.amount || 0);
  const statementHousing = Number(categoryAverages.housing || 0);

  if (declaredHousing > 0 && statementHousing > 0) {
    const diff = Math.abs(statementHousing - declaredHousing);
    if (diff >= 500 && diff / declaredHousing >= 0.12) {
      conflicts.push({
        id: 'housing_rent',
        key: 'housing',
        label: 'Rent & Housing',
        categorySlug: 'housing',
        sourceType: rentItem ? 'recurring' : 'draft_expense',
        targetId: rentItem?.id || null,
        onboardingValue: roundMoney(declaredHousing),
        statementValue: roundMoney(statementHousing),
      });
    }
  }

  // 3. Major onboarding draft category estimates (groceries, dining, transport, utilities)
  const CHECK_SLUGS = [
    { slug: 'groceries', label: 'Groceries' },
    { slug: 'dining', label: 'Dining & Coffee' },
    { slug: 'transport', label: 'Transport & Fuel' },
    { slug: 'utilities', label: 'Bills & Utilities' },
  ];

  for (const item of CHECK_SLUGS) {
    const declared = Number(draftExpenses[item.slug]?.amount || 0);
    const actual = Number(categoryAverages[item.slug] || 0);
    if (declared > 0 && actual > 0) {
      const diff = Math.abs(actual - declared);
      if (diff >= 500 && diff / declared >= 0.25) {
        conflicts.push({
          id: `exp_${item.slug}`,
          key: item.slug,
          label: item.label,
          categorySlug: item.slug,
          sourceType: 'draft_expense',
          targetId: null,
          onboardingValue: roundMoney(declared),
          statementValue: roundMoney(actual),
        });
      }
    }
  }

  return conflicts.slice(0, 4);
}

export async function createStatementFromUpload(userId, file, { password = null } = {}) {
  if (!file || !file.buffer) {
    throw new AppError({
      statusCode: 400,
      code: 'FILE_REQUIRED',
      message: 'Please choose a PDF bank statement file to upload.',
    });
  }

  const isPdfName = String(file.originalname || '').toLowerCase().endsWith('.pdf');
  const isPdfMime = file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
  if ((!isPdfMime && !isPdfName) || !isPdfMagicBytes(file.buffer)) {
    throw new AppError({
      statusCode: 400,
      code: 'NOT_A_PDF',
      message: 'Only valid PDF bank statements are supported.',
    });
  }

  const insertRes = await query(
    `INSERT INTO statements (user_id, file_name, file_size, status, stage)
     VALUES ($1, $2, $3, 'parsing', 'uploading')
     RETURNING *`,
    [userId, file.originalname || 'statement.pdf', file.size || file.buffer.length]
  );

  const statement = insertRes.rows[0];
  await saveTempPdf(statement.id, file.buffer);

  // Start async background extraction pipeline immediately
  setImmediate(() => {
    runStatementExtractionJob({
      statementId: statement.id,
      userId,
      password: password || null,
    });
  });

  return formatStatement(statement);
}

export async function retryStatementWithPassword(userId, statementId, password) {
  await assertStatementOwnership(userId, statementId);

  try {
    await readTempPdf(statementId);
  } catch {
    throw new AppError({
      statusCode: 410,
      code: 'STATEMENT_FILE_EXPIRED',
      message: 'Please re-select your PDF file to enter the password.',
    });
  }

  const updated = await query(
    `UPDATE statements
     SET status = 'parsing', stage = 'reading_pages', error_code = NULL, error_message = NULL, updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [statementId, userId]
  );

  setImmediate(() => {
    runStatementExtractionJob({
      statementId,
      userId,
      password,
    });
  });

  return formatStatement(updated.rows[0]);
}

export async function listStatements(userId) {
  const res = await query(
    `SELECT * FROM statements
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId]
  );
  return res.rows.map(formatStatement);
}

export async function listCategories(userId) {
  const res = await query(
    `SELECT id, slug, name, type, icon, color, sort_order
     FROM categories
     WHERE user_id IS NULL OR user_id = $1
     ORDER BY type ASC, sort_order ASC`,
    [userId]
  );
  return res.rows;
}

export async function getStatementDetails(userId, statementId) {
  const row = await assertStatementOwnership(userId, statementId);
  const statement = formatStatement(row);

  const txRes = await query(
    `SELECT st.*,
            c.slug AS category_slug,
            c.name AS category_name,
            c.icon AS category_icon,
            c.color AS category_color
     FROM statement_transactions st
     LEFT JOIN categories c ON c.id = st.category_id
     WHERE st.statement_id = $1 AND st.user_id = $2 AND st.selected = true
     ORDER BY st.occurred_on DESC, st.created_at ASC`,
    [statementId, userId]
  );

  const transactions = txRes.rows.map(formatStagedTx);
  const conflicts =
    statement.status === 'ready_for_review'
      ? await computeOnboardingConflicts(userId, statement.summary)
      : [];

  return {
    statement,
    transactions,
    conflicts,
  };
}

async function recomputeAndSaveSummary(client, statementId, userId) {
  const stmtRes = await client.query('SELECT * FROM statements WHERE id = $1 LIMIT 1', [statementId]);
  const stmt = stmtRes.rows[0];
  if (!stmt) return;

  const txRes = await client.query(
    `SELECT st.*, c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM statement_transactions st
     LEFT JOIN categories c ON c.id = st.category_id
     WHERE st.statement_id = $1 AND st.user_id = $2 AND st.selected = true`,
    [statementId, userId]
  );

  let totalIn = 0;
  let totalOut = 0;
  let recurringCount = 0;
  let needsReviewCount = 0;
  let minDate = null;
  let maxDate = null;
  const catMap = new Map();
  const monthsSet = new Set();

  for (const r of txRes.rows) {
    const amt = Number(r.amount);
    const dStr = formatPgDate(r.occurred_on) || '';
    monthsSet.add(dStr.slice(0, 7));
    if (!minDate || dStr < minDate) minDate = dStr;
    if (!maxDate || dStr > maxDate) maxDate = dStr;
    if (r.is_recurring) recurringCount += 1;
    if (r.needs_review) needsReviewCount += 1;

    if (r.type === 'income') {
      totalIn += amt;
    } else {
      totalOut += amt;
      const slug = r.category_slug || 'other_expense';
      const cur = catMap.get(slug) || {
        categoryId: r.category_id,
        slug,
        name: r.category_name || 'Other Expense',
        icon: r.category_icon || 'circle-ellipsis',
        color: r.category_color || '#64748B',
        total: 0,
        count: 0,
      };
      cur.total = roundMoney(cur.total + amt);
      cur.count += 1;
      catMap.set(slug, cur);
    }
  }

  const monthSpan = Math.max(1, monthsSet.size);
  const sorted = Array.from(catMap.values()).sort((a, b) => b.total - a.total);
  const topCategories = sorted.slice(0, 5).map((cat) => ({
    ...cat,
    percentage: totalOut > 0 ? Math.round((cat.total / totalOut) * 1000) / 10 : 0,
  }));

  const categoryAverages = {};
  for (const cat of sorted) {
    categoryAverages[cat.slug] = roundMoney(cat.total / monthSpan);
  }

  const nextSummary = {
    ...(stmt.summary || {}),
    periodStart: minDate || stmt.summary?.periodStart || null,
    periodEnd: maxDate || stmt.summary?.periodEnd || null,
    totalIn: roundMoney(totalIn),
    totalOut: roundMoney(totalOut),
    net: roundMoney(totalIn - totalOut),
    monthlyIncomeAverage: roundMoney(totalIn / monthSpan),
    monthlyExpenseAverage: roundMoney(totalOut / monthSpan),
    transactionCount: txRes.rows.length,
    recurringCount,
    needsReviewCount,
    topCategories,
    categoryAverages,
  };

  await client.query(
    `UPDATE statements
     SET summary = $2::jsonb, updated_at = now()
     WHERE id = $1`,
    [statementId, JSON.stringify(nextSummary)]
  );
}

export async function updateStatementTransaction(userId, statementId, txId, payload) {
  return withTransaction(async (client) => {
    await assertStatementOwnership(userId, statementId, client);

    const existingRes = await client.query(
      'SELECT * FROM statement_transactions WHERE id = $1 AND statement_id = $2 AND user_id = $3 LIMIT 1',
      [txId, statementId, userId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Transaction not found.' });
    }

    let resolvedCategoryId = payload.categoryId !== undefined ? payload.categoryId : existing.category_id;
    if (payload.categorySlug) {
      const catRes = await client.query(
        'SELECT id FROM categories WHERE slug = $1 AND (user_id IS NULL OR user_id = $2) LIMIT 1',
        [payload.categorySlug, userId]
      );
      if (catRes.rows[0]) resolvedCategoryId = catRes.rows[0].id;
    }

    const nextType = payload.type ?? existing.type;
    const nextDirection = nextType === 'income' ? 'credit' : 'debit';

    await client.query(
      `UPDATE statement_transactions
       SET type = $1,
           direction = $2,
           amount = $3,
           category_id = $4,
           description = $5,
           merchant = $6,
           occurred_on = $7,
           needs_review = false,
           confidence = 1.0,
           updated_at = now()
       WHERE id = $8 AND statement_id = $9 AND user_id = $10`,
      [
        nextType,
        nextDirection,
        payload.amount !== undefined ? roundMoney(payload.amount) : existing.amount,
        resolvedCategoryId,
        payload.description !== undefined ? payload.description : existing.description,
        payload.merchant !== undefined ? payload.merchant : existing.merchant,
        payload.occurredOn !== undefined ? payload.occurredOn : existing.occurred_on,
        txId,
        statementId,
        userId,
      ]
    );

    await recomputeAndSaveSummary(client, statementId, userId);

    const updatedRes = await client.query(
      `SELECT st.*, c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM statement_transactions st
       LEFT JOIN categories c ON c.id = st.category_id
       WHERE st.id = $1 LIMIT 1`,
      [txId]
    );

    return formatStagedTx(updatedRes.rows[0]);
  });
}

export async function bulkUpdateStatementTransactions(userId, statementId, { transactionIds, categoryId, categorySlug }) {
  return withTransaction(async (client) => {
    await assertStatementOwnership(userId, statementId, client);

    let resolvedCategoryId = categoryId || null;
    if (!resolvedCategoryId && categorySlug) {
      const catRes = await client.query(
        'SELECT id FROM categories WHERE slug = $1 AND (user_id IS NULL OR user_id = $2) LIMIT 1',
        [categorySlug, userId]
      );
      resolvedCategoryId = catRes.rows[0]?.id || null;
    }

    if (!resolvedCategoryId) {
      throw new AppError({ statusCode: 400, code: 'INVALID_CATEGORY', message: 'Valid category is required.' });
    }

    await client.query(
      `UPDATE statement_transactions
       SET category_id = $1, needs_review = false, confidence = 1.0, updated_at = now()
       WHERE statement_id = $2 AND user_id = $3 AND id = ANY($4::uuid[])`,
      [resolvedCategoryId, statementId, userId, transactionIds]
    );

    await recomputeAndSaveSummary(client, statementId, userId);
    return { updatedCount: transactionIds.length };
  });
}

export async function addStatementTransaction(userId, statementId, payload) {
  return withTransaction(async (client) => {
    await assertStatementOwnership(userId, statementId, client);

    let resolvedCategoryId = payload.categoryId || null;
    if (!resolvedCategoryId && payload.categorySlug) {
      const catRes = await client.query(
        'SELECT id FROM categories WHERE slug = $1 AND (user_id IS NULL OR user_id = $2) LIMIT 1',
        [payload.categorySlug, userId]
      );
      resolvedCategoryId = catRes.rows[0]?.id || null;
    }

    const direction = payload.type === 'income' ? 'credit' : 'debit';
    const externalHash = computeExternalHash({
      occurredOn: payload.occurredOn,
      amount: payload.amount,
      direction,
      description: payload.description,
      occurrence: Date.now() % 100000,
    });

    const insertRes = await client.query(
      `INSERT INTO statement_transactions (
         statement_id, user_id, type, direction, amount, category_id,
         description, merchant, occurred_on, external_hash, confidence,
         needs_review, selected, confirmed
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1.0,false,true,false)
       RETURNING id`,
      [
        statementId,
        userId,
        payload.type,
        direction,
        roundMoney(payload.amount),
        resolvedCategoryId,
        payload.description,
        payload.merchant || payload.description.slice(0, 60),
        payload.occurredOn,
        externalHash,
      ]
    );

    await recomputeAndSaveSummary(client, statementId, userId);

    const fetched = await client.query(
      `SELECT st.*, c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM statement_transactions st
       LEFT JOIN categories c ON c.id = st.category_id
       WHERE st.id = $1 LIMIT 1`,
      [insertRes.rows[0].id]
    );
    return formatStagedTx(fetched.rows[0]);
  });
}

export async function deleteStatementTransaction(userId, statementId, txId) {
  return withTransaction(async (client) => {
    await assertStatementOwnership(userId, statementId, client);

    const res = await client.query(
      `UPDATE statement_transactions
       SET selected = false, updated_at = now()
       WHERE id = $1 AND statement_id = $2 AND user_id = $3
       RETURNING id`,
      [txId, statementId, userId]
    );
    if (!res.rows[0]) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Transaction not found.' });
    }

    await recomputeAndSaveSummary(client, statementId, userId);
    return { deletedId: txId };
  });
}

export async function deleteStatement(userId, statementId) {
  await assertStatementOwnership(userId, statementId);
  await query('DELETE FROM statements WHERE id = $1 AND user_id = $2', [statementId, userId]);
  await deleteTempPdf(statementId);
  return { deletedId: statementId };
}

export async function confirmStatement(userId, statementId, { conflictResolutions = [] } = {}) {
  const result = await withTransaction(async (client) => {
    const stmt = await assertStatementOwnership(userId, statementId, client);
    if (stmt.status === 'parsing') {
      throw new AppError({
        statusCode: 409,
        code: 'STILL_PROCESSING',
        message: 'Your statement is still being processed.',
      });
    }

    const stagedRes = await client.query(
      `SELECT * FROM statement_transactions
       WHERE statement_id = $1 AND user_id = $2 AND selected = true AND confirmed = false
       ORDER BY occurred_on DESC, created_at ASC`,
      [statementId, userId]
    );

    let importedCount = 0;
    let duplicatesSkipped = 0;
    let totalImportedIn = 0;
    let totalImportedOut = 0;

    for (const row of stagedRes.rows) {
      const txType = row.type === 'transfer' ? 'expense' : row.type;
      const amount = roundMoney(row.amount);
      if (amount <= 0) continue;

      const ins = await client.query(
        `INSERT INTO transactions (
           user_id, type, amount, category_id, description, merchant,
           occurred_on, source, statement_id, external_hash
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,'statement',$8,$9)
         ON CONFLICT (user_id, external_hash) WHERE external_hash IS NOT NULL
         DO NOTHING
         RETURNING id`,
        [
          userId,
          txType,
          amount,
          row.category_id,
          row.description,
          row.merchant,
          row.occurred_on,
          statementId,
          row.external_hash,
        ]
      );

      if (ins.rows[0]) {
        importedCount += 1;
        if (txType === 'income') totalImportedIn += amount;
        else totalImportedOut += amount;
      } else {
        duplicatesSkipped += 1;
      }
    }

    await client.query(
      `UPDATE statement_transactions
       SET confirmed = true, updated_at = now()
       WHERE statement_id = $1 AND user_id = $2 AND selected = true`,
      [statementId, userId]
    );

    await recomputeAndSaveSummary(client, statementId, userId);

    const refreshedStmtRes = await client.query('SELECT * FROM statements WHERE id = $1 LIMIT 1', [
      statementId,
    ]);
    const summary = refreshedStmtRes.rows[0]?.summary || {};

    // Apply any user-selected onboarding conflict resolutions ("from statement" values)
    const profileRes = await client.query(
      'SELECT draft, delete_statement_after_parse FROM profiles WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    const currentDraft = profileRes.rows[0]?.draft || {};
    const deleteAfterParse = profileRes.rows[0]?.delete_statement_after_parse ?? true;

    const nextDraft = {
      ...currentDraft,
      statementStatus: 'uploaded',
      fromStatement: {
        statementId,
        importedAt: new Date().toISOString(),
        monthlyIncomeAverage: summary.monthlyIncomeAverage || 0,
        categoryAverages: summary.categoryAverages || {},
      },
    };

    const nextExpenseEstimates = { ...(currentDraft.expenseEstimates || {}) };

    for (const resItem of conflictResolutions) {
      if (resItem.choice !== 'statement') continue;
      if (resItem.sourceType === 'income' && resItem.targetId) {
        await client.query(
          `UPDATE income_sources
           SET amount = $1, frequency = 'monthly', source = 'statement', updated_at = now()
           WHERE id = $2 AND user_id = $3`,
          [roundMoney(resItem.statementValue), resItem.targetId, userId]
        );
      } else if (resItem.sourceType === 'recurring' && resItem.targetId) {
        await client.query(
          `UPDATE recurring_items
           SET amount = $1, frequency = 'monthly', source = 'statement', updated_at = now()
           WHERE id = $2 AND user_id = $3`,
          [roundMoney(resItem.statementValue), resItem.targetId, userId]
        );
      } else if (resItem.categorySlug) {
        nextExpenseEstimates[resItem.categorySlug] = {
          ...(nextExpenseEstimates[resItem.categorySlug] || {}),
          amount: roundMoney(resItem.statementValue),
          na: false,
          source: 'statement',
        };
      }
    }

    nextDraft.expenseEstimates = nextExpenseEstimates;

    await client.query(
      `UPDATE profiles
       SET draft = $2::jsonb, updated_at = now()
       WHERE user_id = $1`,
      [userId, JSON.stringify(nextDraft)]
    );

    const updatedStmtRes = await client.query(
      `UPDATE statements
       SET status = 'confirmed', updated_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [statementId, userId]
    );

    return {
      statement: formatStatement(updatedStmtRes.rows[0]),
      importedCount,
      duplicatesSkipped,
      totalImportedIn: roundMoney(totalImportedIn),
      totalImportedOut: roundMoney(totalImportedOut),
      categoryAverages: summary.categoryAverages || {},
      deleteAfterParse,
    };
  });

  if (result.deleteAfterParse) {
    await deleteTempPdf(statementId);
  }

  const { deleteAfterParse: _omit, ...publicResult } = result;
  return publicResult;
}
