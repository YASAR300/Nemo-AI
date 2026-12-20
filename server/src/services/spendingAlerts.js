import { logger } from '../config/logger.js';
import { query } from '../db/pool.js';
import { formatPgDate, roundMoney } from '../utils/money.js';
import { dispatchNotification, getPreferences } from './notificationService.js';

/**
 * Evaluate category and total monthly budget thresholds after an expense mutation.
 * Deduplicates per month + category + threshold so identical alerts never fire twice.
 */
export async function onFinancialMutation({
  userId,
  entity,
  action,
  type = null,
  categoryId = null,
  occurredOn = null,
}) {
  if (!userId || action === 'delete') {
    return { budgetAlert: null };
  }

  if (entity !== 'transaction' || type !== 'expense') {
    return { budgetAlert: null };
  }

  const refDate = formatPgDate(occurredOn) || formatPgDate(new Date());
  const monthKey = refDate.slice(0, 7);
  const monthStart = `${monthKey}-01`;
  const [y, m] = monthStart.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthEnd = `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;

  const { preferences } = await getPreferences(userId);
  const thresholdPct = Number(preferences?.alertThresholdPct ?? 80);

  let budgetAlert = null;

  if (categoryId) {
    const res = await query(
      `SELECT c.name AS category_name,
              c.slug AS category_slug,
              cb.allocated_amount,
              COALESCE((
                SELECT SUM(t.amount)
                FROM transactions t
                WHERE t.user_id = $1
                  AND t.excluded = false
                  AND t.type = 'expense'
                  AND t.category_id = $2
                  AND t.occurred_on BETWEEN $4 AND $5
              ), 0) AS spent_amount
       FROM category_budgets cb
       JOIN budgets b ON b.id = cb.budget_id
       JOIN categories c ON c.id = cb.category_id
       WHERE cb.user_id = $1
         AND cb.category_id = $2
         AND b.month = $3::date
       LIMIT 1`,
      [userId, categoryId, monthStart, monthStart, monthEnd]
    );

    const row = res.rows[0];
    if (row) {
      const allocated = roundMoney(row.allocated_amount);
      const spent = roundMoney(row.spent_amount);
      if (allocated > 0) {
        const pctUsed = Math.round((spent / allocated) * 100);
        const status = pctUsed >= 100 ? 'over' : pctUsed >= thresholdPct ? 'warning' : 'under';
        budgetAlert = {
          categoryName: row.category_name,
          categorySlug: row.category_slug,
          allocated,
          spent,
          pctUsed,
          status,
        };

        if (pctUsed >= 100) {
          dispatchNotification(userId, {
            type: 'budget_alert',
            title: `${row.category_name} crossed 100% of its budget`,
            body: `Spent ₹${spent.toLocaleString('en-IN')} against your ₹${allocated.toLocaleString('en-IN')} limit.`,
            data: { route: '/(tabs)/plan', categorySlug: row.category_slug },
            dedupeKey: `budget:${monthKey}:${row.category_slug}:100`,
          }).catch((err) => logger.warn({ err }, 'Category 100% alert failed'));
        } else if (pctUsed >= thresholdPct) {
          dispatchNotification(userId, {
            type: 'budget_alert',
            title: `${row.category_name} reached ${pctUsed}% of its budget`,
            body: `You've used ₹${spent.toLocaleString('en-IN')} of your ₹${allocated.toLocaleString('en-IN')} limit.`,
            data: { route: '/(tabs)/plan', categorySlug: row.category_slug },
            dedupeKey: `budget:${monthKey}:${row.category_slug}:${thresholdPct}`,
          }).catch((err) => logger.warn({ err }, 'Category threshold alert failed'));
        }
      }
    }
  }

  // Also evaluate overall monthly budget cap asynchronously
  const totalRes = await query(
    `SELECT b.total_amount,
            COALESCE((
              SELECT SUM(t.amount)
              FROM transactions t
              WHERE t.user_id = $1
                AND t.excluded = false
                AND t.type = 'expense'
                AND t.occurred_on BETWEEN $3 AND $4
            ), 0) AS total_spent
     FROM budgets b
     WHERE b.user_id = $1 AND b.month = $2::date
     LIMIT 1`,
    [userId, monthStart, monthStart, monthEnd]
  );

  const tot = totalRes.rows[0];
  if (tot && Number(tot.total_amount) > 0) {
    const cap = roundMoney(tot.total_amount);
    const totalSpent = roundMoney(tot.total_spent);
    const totalPct = Math.round((totalSpent / cap) * 100);
    if (totalPct >= 100) {
      dispatchNotification(userId, {
        type: 'budget_alert',
        title: `Monthly budget cap exceeded (${totalPct}%)`,
        body: `Total expenses reached ₹${totalSpent.toLocaleString('en-IN')} vs ₹${cap.toLocaleString('en-IN')} planned.`,
        data: { route: '/(tabs)/plan' },
        dedupeKey: `budget:${monthKey}:total:100`,
      }).catch((err) => logger.warn({ err }, 'Total budget 100% alert failed'));
    } else if (totalPct >= thresholdPct) {
      dispatchNotification(userId, {
        type: 'budget_alert',
        title: `Monthly spending hit ${totalPct}% of cap`,
        body: `Spent ₹${totalSpent.toLocaleString('en-IN')} of ₹${cap.toLocaleString('en-IN')} so far this month.`,
        data: { route: '/(tabs)/plan' },
        dedupeKey: `budget:${monthKey}:total:${thresholdPct}`,
      }).catch((err) => logger.warn({ err }, 'Total budget threshold alert failed'));
    }
  }

  return { budgetAlert };
}
