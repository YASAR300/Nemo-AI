import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { query, withTransaction } from '../db/pool.js';
import { advanceDateByFrequency, formatPgDate } from '../utils/money.js';

/**
 * Materialise due recurring_items into transactions with source = 'recurring'
 * and advance each item's next_due_date safely inside a transaction.
 */
export async function materialiseDueRecurringItems(asOfDate = null) {
  const todayStr = formatPgDate(asOfDate || new Date());
  const dueRes = await query(
    `SELECT *
     FROM recurring_items
     WHERE is_active = true
       AND next_due_date IS NOT NULL
       AND next_due_date <= $1::date
       AND amount > 0`,
    [todayStr]
  );

  let createdCount = 0;

  for (const item of dueRes.rows) {
    let cursorDue = formatPgDate(item.next_due_date);
    let safety = 0;

    await withTransaction(async (client) => {
      while (cursorDue && cursorDue <= todayStr && safety < 12) {
        safety += 1;
        const hash = `rec:${item.id}:${cursorDue}`;
        const ins = await client.query(
          `INSERT INTO transactions (
            user_id, type, amount, category_id, description, merchant, occurred_on,
            source, recurring_item_id, external_hash
          )
          VALUES ($1, 'expense', $2, $3, $4, $5, $6, 'recurring', $7, $8)
          ON CONFLICT (user_id, external_hash) WHERE external_hash IS NOT NULL DO NOTHING
          RETURNING id`,
          [
            item.user_id,
            item.amount,
            item.category_id,
            item.name,
            item.name,
            cursorDue,
            item.id,
            hash,
          ]
        );
        if (ins.rows[0]) {
          createdCount += 1;
        }
        cursorDue = advanceDateByFrequency(cursorDue, item.frequency);
      }

      await client.query(
        'UPDATE recurring_items SET next_due_date = $1, updated_at = now() WHERE id = $2',
        [cursorDue, item.id]
      );
    });
  }

  return { checked: dueRes.rows.length, createdCount };
}

let scheduledTask = null;

/**
 * Start the daily node-cron job that materialises due recurring expenses.
 */
export function startRecurringCron() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('5 0 * * *', async () => {
    try {
      const res = await materialiseDueRecurringItems();
      logger.info(res, 'Recurring expense cron run completed');
    } catch (err) {
      logger.error({ err }, 'Recurring expense cron run failed');
    }
  });
  return scheduledTask;
}

export function stopRecurringCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
