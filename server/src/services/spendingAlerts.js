import { query } from '../db/pool.js';
import { formatPgDate, roundMoney } from '../utils/money.js';

/**
 * Check budget alert state after any financial mutation (Step 11 will dispatch push/inbox alerts here).
 * Also returns a live category-budget reaction message when an expense affects a budgeted category.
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

  // Only inspect category budget pace on expense creation/update
  if (entity !== 'transaction' || type !== 'expense' || !categoryId) {
    return { budgetAlert: null };
  }

  const refDate = formatPgDate(occurredOn) || formatPgDate(new Date());
  const monthStart = `${refDate.slice(0, 7)}-01`;
  const [y, m] = monthStart.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthEnd = `${refDate.slice(0, 7)}-${String(daysInMonth).padStart(2, '0')}`;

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
  if (!row) return { budgetAlert: null };

  const allocated = roundMoney(row.allocated_amount);
  const spent = roundMoney(row.spent_amount);
  if (allocated <= 0) return { budgetAlert: null };

  const pctUsed = Math.round((spent / allocated) * 100);
  const status = pctUsed > 100 ? 'over' : pctUsed >= 75 ? 'warning' : 'under';

  // Step 11 hook: notificationService.enqueueSpendingAlert(userId, ...) will plug in here
  return {
    budgetAlert: {
      categoryName: row.category_name,
      categorySlug: row.category_slug,
      allocated,
      spent,
      pctUsed,
      status,
    },
  };
}
