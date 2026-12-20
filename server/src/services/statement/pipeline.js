import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { extractText, getDocumentProxy } from 'unpdf';
import { logger } from '../../config/logger.js';
import { query, withTransaction } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { roundMoney } from '../../utils/money.js';
import { dispatchNotification } from '../notificationService.js';
import { categoriseByRules, detectRecurringIndices } from './categoriser.js';
import {
  batchCategoriseWithLlm,
  extractFromPageChunksWithLlm,
  extractFromScannedPdfWithLlm,
  isLlmConfigured,
} from './llmExtractor.js';
import { computeExternalHash, parseTextTransactionsDeterministic } from './parsers.js';

const TEMP_DIR = path.join(os.tmpdir(), 'nemo-statements');

export async function ensureTempDir() {
  await fs.mkdir(TEMP_DIR, { recursive: true });
}

export function getTempPdfPath(statementId) {
  return path.join(TEMP_DIR, `${statementId}.pdf`);
}

export async function saveTempPdf(statementId, buffer) {
  await ensureTempDir();
  await fs.writeFile(getTempPdfPath(statementId), buffer);
}

export async function readTempPdf(statementId) {
  return fs.readFile(getTempPdfPath(statementId));
}

export async function deleteTempPdf(statementId) {
  try {
    await fs.unlink(getTempPdfPath(statementId));
  } catch {
    // Already removed
  }
}

export function isPdfMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  const head = buffer.subarray(0, 16).toString('latin1').trimStart();
  return head.startsWith('%PDF-');
}

async function updateStage(statementId, stage, fields = {}) {
  const keys = Object.keys(fields);
  const sets = ['stage = $2', 'updated_at = now()'];
  const values = [statementId, stage];

  keys.forEach((key) => {
    values.push(fields[key]);
    sets.push(`${key} = $${values.length}`);
  });

  await query(`UPDATE statements SET ${sets.join(', ')} WHERE id = $1`, values);
}

async function extractPagesWithUnpdf(buffer, password) {
  let pdfProxy = null;
  try {
    const options = password ? { password } : {};
    pdfProxy = await getDocumentProxy(new Uint8Array(buffer), options);
    const { totalPages, text } = await extractText(pdfProxy, { mergePages: false });
    return {
      pageCount: Number(totalPages || (Array.isArray(text) ? text.length : 1)),
      pageTexts: Array.isArray(text) ? text : [String(text || '')],
    };
  } catch (err) {
    const errName = err?.name || '';
    const errMsg = String(err?.message || '');
    if (errName === 'PasswordException' || /password/i.test(errMsg)) {
      const isWrong = err?.code === 2 || /incorrect password/i.test(errMsg);
      throw new AppError({
        statusCode: 400,
        code: 'PASSWORD_REQUIRED',
        message: isWrong
          ? 'The PDF password was incorrect. Please try again.'
          : 'This PDF is password-protected. Enter the PDF password to unlock it.',
        details: { incorrectPassword: isWrong },
      });
    }
    throw err;
  } finally {
    try {
      await pdfProxy?.destroy?.();
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function loadCategoriesMap(userId) {
  const res = await query(
    `SELECT id, slug, name, type, icon, color
     FROM categories
     WHERE user_id IS NULL OR user_id = $1
     ORDER BY is_system DESC, sort_order ASC`,
    [userId]
  );

  const bySlug = new Map();
  for (const row of res.rows) {
    if (!bySlug.has(row.slug) || row.user_id) {
      bySlug.set(row.slug, row);
    }
  }
  return bySlug;
}

function buildStatementSummary({ transactions, meta, pageCount }) {
  let totalIn = 0;
  let totalOut = 0;
  let minDate = meta.periodStart || null;
  let maxDate = meta.periodEnd || null;
  let recurringCount = 0;
  let needsReviewCount = 0;

  const expenseByCat = new Map();
  const monthsSet = new Set();
  const detectedSubscriptions = [];
  const seenSubs = new Set();

  for (const tx of transactions) {
    if (tx.occurredOn) {
      monthsSet.add(tx.occurredOn.slice(0, 7));
      if (!minDate || tx.occurredOn < minDate) minDate = tx.occurredOn;
      if (!maxDate || tx.occurredOn > maxDate) maxDate = tx.occurredOn;
    }

    if (tx.needsReview) needsReviewCount += 1;
    if (tx.isRecurring) {
      recurringCount += 1;
      const subKey = `${tx.merchant.toLowerCase()}|${Math.round(tx.amount)}`;
      if (!seenSubs.has(subKey)) {
        seenSubs.add(subKey);
        detectedSubscriptions.push({
          merchant: tx.merchant,
          amount: roundMoney(tx.amount),
          categorySlug: tx.categorySlug,
        });
      }
    }

    if (tx.type === 'income') {
      totalIn += tx.amount;
    } else if (tx.type === 'expense') {
      totalOut += tx.amount;
      const existing = expenseByCat.get(tx.categorySlug) || {
        categoryId: tx.categoryId,
        slug: tx.categorySlug,
        name: tx.categoryName,
        icon: tx.categoryIcon,
        color: tx.categoryColor,
        total: 0,
        count: 0,
      };
      existing.total = roundMoney(existing.total + tx.amount);
      existing.count += 1;
      expenseByCat.set(tx.categorySlug, existing);
    }
  }

  let monthSpan = Math.max(1, monthsSet.size);
  if (minDate && maxDate) {
    const days =
      Math.max(1, (Date.parse(`${maxDate}T00:00:00Z`) - Date.parse(`${minDate}T00:00:00Z`)) / 86400000 + 1);
    monthSpan = Math.max(1, Math.round((days / 30) * 10) / 10);
    if (days <= 35) monthSpan = 1;
  }

  const sortedCategories = Array.from(expenseByCat.values()).sort((a, b) => b.total - a.total);
  const topCategories = sortedCategories.slice(0, 5).map((cat) => ({
    ...cat,
    percentage: totalOut > 0 ? Math.round((cat.total / totalOut) * 1000) / 10 : 0,
  }));

  const categoryAverages = {};
  for (const cat of sortedCategories) {
    categoryAverages[cat.slug] = roundMoney(cat.total / monthSpan);
  }

  return {
    periodStart: minDate,
    periodEnd: maxDate,
    openingBalance: meta.openingBalance,
    closingBalance: meta.closingBalance,
    pageCount,
    totalIn: roundMoney(totalIn),
    totalOut: roundMoney(totalOut),
    net: roundMoney(totalIn - totalOut),
    monthlyIncomeAverage: roundMoney(totalIn / monthSpan),
    monthlyExpenseAverage: roundMoney(totalOut / monthSpan),
    transactionCount: transactions.length,
    recurringCount,
    needsReviewCount,
    topCategories,
    categoryAverages,
    detectedSubscriptions: detectedSubscriptions.slice(0, 12),
  };
}

/**
 * Execute the full async statement extraction & categorisation job, persisting stage progress in DB.
 * Never logs raw PDF text or sensitive statement descriptions.
 */
export async function runStatementExtractionJob({ statementId, userId, password = null }) {
  let deleteAfterParse = true;
  let keepTempForPasswordRetry = false;

  try {
    const prefRes = await query(
      'SELECT delete_statement_after_parse FROM profiles WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    deleteAfterParse = prefRes.rows[0]?.delete_statement_after_parse ?? true;

    const buffer = await readTempPdf(statementId);

    // Stage 1: Reading pages
    await updateStage(statementId, 'reading_pages', {
      status: 'parsing',
      error_code: null,
      error_message: null,
    });

    if (!isPdfMagicBytes(buffer)) {
      throw new AppError({
        statusCode: 400,
        code: 'NOT_A_PDF',
        message: 'That file does not appear to be a valid PDF document.',
      });
    }

    const { pageCount, pageTexts } = await extractPagesWithUnpdf(buffer, password);
    await updateStage(statementId, 'finding_transactions', {
      page_count: pageCount,
    });

    // Stage 2: Finding transactions (text chunks vs scanned PDF document fallback)
    const nonWhitespaceChars = pageTexts.join('').replace(/\s+/g, '').length;
    let extracted = null;

    if (nonWhitespaceChars < 80) {
      if (!isLlmConfigured()) {
        throw new AppError({
          statusCode: 422,
          code: 'SCANNED_UNREADABLE',
          message:
            'This PDF appears to be a scanned image with no readable text, and AI document OCR is currently unavailable.',
        });
      }
      extracted = await extractFromScannedPdfWithLlm(buffer);
    } else {
      const deterministic = parseTextTransactionsDeterministic(pageTexts);
      if (isLlmConfigured()) {
        try {
          const llmResult = await extractFromPageChunksWithLlm(pageTexts);
          if (llmResult.transactions.length > 0) {
            extracted = {
              meta: {
                bankName: llmResult.meta.bankName || deterministic.meta.bankName,
                accountLast4: llmResult.meta.accountLast4 || deterministic.meta.accountLast4,
                periodStart: llmResult.meta.periodStart || deterministic.meta.periodStart,
                periodEnd: llmResult.meta.periodEnd || deterministic.meta.periodEnd,
                openingBalance:
                  llmResult.meta.openingBalance ?? deterministic.meta.openingBalance,
                closingBalance:
                  llmResult.meta.closingBalance ?? deterministic.meta.closingBalance,
              },
              transactions: llmResult.transactions,
            };
          } else {
            extracted = deterministic;
          }
        } catch (llmErr) {
          if (deterministic.transactions.length > 0) {
            extracted = deterministic;
          } else {
            throw llmErr;
          }
        }
      } else {
        extracted = deterministic;
      }
    }

    if (!extracted || !extracted.transactions || extracted.transactions.length === 0) {
      throw new AppError({
        statusCode: 422,
        code: 'NO_TRANSACTIONS_FOUND',
        message: 'Nemo scanned the pages but could not find any transaction rows in this PDF.',
      });
    }

    // Stage 3: Categorising (rules first -> LLM batch for uncertain -> recurring detection)
    await updateStage(statementId, 'categorising');

    const categoriesBySlug = await loadCategoriesMap(userId);
    const categoriesArray = Array.from(categoriesBySlug.values());
    const occurrenceMap = new Map();

    const stagedRows = extracted.transactions.map((tx) => {
      const occKey = `${tx.occurredOn}|${Number(tx.amount).toFixed(2)}|${tx.direction}|${tx.description
        .toLowerCase()
        .slice(0, 60)}`;
      const occurrence = (occurrenceMap.get(occKey) || 0) + 1;
      occurrenceMap.set(occKey, occurrence);

      const ruleMatch = categoriseByRules(tx, categoriesBySlug);
      const cat = categoriesBySlug.get(ruleMatch.categorySlug);

      return {
        occurredOn: tx.occurredOn,
        description: tx.description,
        merchant: ruleMatch.merchant,
        amount: roundMoney(tx.amount),
        direction: tx.direction,
        type: tx.direction === 'credit' ? 'income' : 'expense',
        runningBalance: tx.runningBalance ?? null,
        categoryId: cat?.id || null,
        categorySlug: ruleMatch.categorySlug,
        categoryName: cat?.name || 'Other',
        categoryIcon: cat?.icon || 'circle-ellipsis',
        categoryColor: cat?.color || '#64748B',
        confidence: ruleMatch.confidence,
        needsReview: ruleMatch.matchedBy === 'fallback' || ruleMatch.confidence < 0.72,
        externalHash: computeExternalHash({
          occurredOn: tx.occurredOn,
          amount: tx.amount,
          direction: tx.direction,
          description: tx.description,
          occurrence,
        }),
        rawLine: tx.rawLine || null,
        isRecurring: false,
      };
    });

    // Batch uncertain rows to LLM if configured
    const uncertain = stagedRows
      .map((row, index) => ({ ...row, index }))
      .filter((r) => r.needsReview);

    if (uncertain.length > 0 && isLlmConfigured()) {
      for (let i = 0; i < uncertain.length; i += 30) {
        const batch = uncertain.slice(i, i + 30);
        try {
          const llmCats = await batchCategoriseWithLlm(batch, categoriesArray);
          for (const item of llmCats) {
            const target = stagedRows[item.index];
            const cat = categoriesBySlug.get(item.categorySlug);
            if (!target || !cat) continue;
            // Respect type match between category and transaction
            const expectedType = target.direction === 'credit' ? 'income' : 'expense';
            if (cat.type !== expectedType) continue;
            target.categoryId = cat.id;
            target.categorySlug = cat.slug;
            target.categoryName = cat.name;
            target.categoryIcon = cat.icon;
            target.categoryColor = cat.color;
            if (item.merchant) target.merchant = item.merchant;
            target.confidence = Math.max(0.5, Math.min(0.95, Number(item.confidence || 0.75)));
            target.needsReview = target.confidence < 0.72;
          }
        } catch {
          // Keep deterministic fallback with needsReview=true if batch fails
        }
      }
    }

    const recurringIndices = detectRecurringIndices(stagedRows);
    for (const idx of recurringIndices) {
      stagedRows[idx].isRecurring = true;
    }

    // Stage 4: Building summary
    await updateStage(statementId, 'building_summary');

    const summary = buildStatementSummary({
      transactions: stagedRows,
      meta: extracted.meta,
      pageCount,
    });

    await withTransaction(async (client) => {
      await client.query('DELETE FROM statement_transactions WHERE statement_id = $1', [statementId]);

      for (const row of stagedRows) {
        await client.query(
          `INSERT INTO statement_transactions (
             statement_id, user_id, type, amount, category_id, description, merchant,
             occurred_on, external_hash, confidence, raw_line, selected, confirmed,
             direction, running_balance, needs_review, is_recurring
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,false,$12,$13,$14,$15)`,
          [
            statementId,
            userId,
            row.type,
            row.amount,
            row.categoryId,
            row.description,
            row.merchant,
            row.occurredOn,
            row.externalHash,
            row.confidence,
            row.rawLine,
            row.direction,
            row.runningBalance,
            row.needsReview,
            row.isRecurring,
          ]
        );
      }

      await client.query(
        `UPDATE statements
         SET status = 'ready_for_review',
             stage = 'ready',
             bank_name = COALESCE($2, bank_name),
             account_last4 = COALESCE($3, account_last4),
             period_start = COALESCE($4, period_start),
             period_end = COALESCE($5, period_end),
             opening_balance = COALESCE($6, opening_balance),
             closing_balance = COALESCE($7, closing_balance),
             page_count = $8,
             summary = $9::jsonb,
             error_code = NULL,
             error_message = NULL,
             updated_at = now()
         WHERE id = $1`,
        [
          statementId,
          extracted.meta.bankName,
          extracted.meta.accountLast4,
          summary.periodStart,
          summary.periodEnd,
          summary.openingBalance,
          summary.closingBalance,
          pageCount,
          JSON.stringify(summary),
        ]
      );
    });

    logger.info(
      { statementId, pageCount, transactionCount: stagedRows.length },
      'Statement extraction completed'
    );

    dispatchNotification(userId, {
      type: 'statement_ready',
      title: 'Your bank statement is ready!',
      body: `Nemo found ${stagedRows.length} transactions across ${pageCount} pages. Tap to review and import.`,
      data: { route: `/statement/${statementId}`, statementId },
      dedupeKey: `statement_ready:${statementId}`,
    }).catch(() => {});
  } catch (err) {
    const code = err instanceof AppError ? err.code : 'EXTRACTION_FAILED';
    const message =
      err instanceof AppError
        ? err.message
        : 'Could not extract transactions from this PDF statement.';

    if (code === 'PASSWORD_REQUIRED') {
      keepTempForPasswordRetry = true;
    }

    await updateStage(statementId, 'failed', {
      status: 'failed',
      error_code: code,
      error_message: message,
    }).catch(() => {});

    logger.warn({ statementId, code }, 'Statement extraction failed');
  } finally {
    if (deleteAfterParse && !keepTempForPasswordRetry) {
      await deleteTempPdf(statementId);
    }
  }
}
