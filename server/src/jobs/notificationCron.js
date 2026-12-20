import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { query } from '../db/pool.js';
import { formatPgDate, roundMoney } from '../utils/money.js';
import { dispatchNotification, processPendingPushReceipts } from '../services/notificationService.js';
import { generateWeeklyRecap } from '../services/recapService.js';

/**
 * Scheduled notification checks:
 * 1) 1st of month -> monthly budget review reminder
 * 2) Last day of month (after 18:00) -> monthly financial summary with real numbers
 * 3) Payday reminder when income_sources.next_pay_date = today
 * 4) Mondays -> weekly savings goal reminder + weekly Nemo recap
 * 5) Verify pending Expo push receipts
 */
export async function runScheduledNotifications(now = new Date()) {
  const todayStr = formatPgDate(now);
  const year = now.getUTCFullYear();
  const monthIdx = now.getUTCMonth();
  const day = now.getUTCDate();
  const dow = now.getUTCDay(); // 1 = Monday
  const monthKey = todayStr.slice(0, 7);
  const lastDayOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();

  let dispatched = 0;

  // 1. 1st of month: budget reminder
  if (day === 1) {
    const users = await query('SELECT id FROM users');
    for (const u of users.rows) {
      const res = await dispatchNotification(u.id, {
        type: 'monthly_budget_reminder',
        title: 'Fresh month, fresh budget',
        body: 'Take 30 seconds to review or set your category caps for the month.',
        data: { route: '/(tabs)/plan' },
        dedupeKey: `monthly_budget:${monthKey}`,
      }).catch(() => null);
      if (res?.notification) dispatched += 1;
    }
  }

  // 2. Last day of month: real-number monthly summary
  if (day === lastDayOfMonth) {
    const monthStart = `${monthKey}-01`;
    const rows = await query(
      `SELECT u.id,
              COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income' AND t.occurred_on BETWEEN $1 AND $2), 0) AS m_in,
              COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense' AND t.occurred_on BETWEEN $1 AND $2), 0) AS m_out
       FROM users u
       LEFT JOIN transactions t ON t.user_id = u.id AND t.excluded = false
       GROUP BY u.id`,
      [monthStart, todayStr]
    );
    for (const r of rows.rows) {
      const mIn = roundMoney(r.m_in);
      const mOut = roundMoney(r.m_out);
      const res = await dispatchNotification(r.id, {
        type: 'monthly_summary',
        title: `Your ${monthKey} money wrap-up`,
        body: `Inflow ₹${mIn.toLocaleString('en-IN')} · Spent ₹${mOut.toLocaleString('en-IN')}. Tap to inspect your breakdown.`,
        data: { route: '/(tabs)' },
        dedupeKey: `monthly_summary:${monthKey}`,
      }).catch(() => null);
      if (res?.notification) dispatched += 1;
    }
  }

  // 3. Payday reminders
  const payRes = await query(
    `SELECT user_id, id, name, amount
     FROM income_sources
     WHERE is_active = true AND next_pay_date = $1::date`,
    [todayStr]
  );
  for (const p of payRes.rows) {
    const res = await dispatchNotification(p.user_id, {
      type: 'payday_checkin',
      title: `Payday: ${p.name}`,
      body: `Expecting ₹${roundMoney(p.amount).toLocaleString('en-IN')} today? Tap to mark it received.`,
      data: { route: '/(tabs)/money', incomeSourceId: p.id },
      dedupeKey: `payday:${p.id}:${todayStr}`,
    }).catch(() => null);
    if (res?.notification) dispatched += 1;
  }

  // 4. Weekly goal nudges & weekly Nemo recap (Mondays)
  if (dow === 1) {
    const goalsRes = await query(
      `SELECT DISTINCT ON (user_id) id, user_id, name, target_amount, current_amount
       FROM goals
       WHERE status = 'active'
       ORDER BY user_id, updated_at DESC`
    );
    for (const g of goalsRes.rows) {
      const left = Math.max(0, roundMoney(Number(g.target_amount) - Number(g.current_amount)));
      const res = await dispatchNotification(g.user_id, {
        type: 'goal_reminder',
        title: `Keep building "${g.name}"`,
        body: `₹${left.toLocaleString('en-IN')} to go. Even a small top-up keeps momentum going.`,
        data: { route: `/goals/${g.id}`, goalId: g.id },
        dedupeKey: `goal_weekly:${g.user_id}:${todayStr}`,
      }).catch(() => null);
      if (res?.notification) dispatched += 1;
    }

    const digestUsers = await query(
      `SELECT user_id FROM notification_prefs WHERE enabled = true AND weekly_digest = true`
    );
    for (const du of digestUsers.rows) {
      const recap = await generateWeeklyRecap(du.user_id).catch(() => null);
      if (recap) {
        const res = await dispatchNotification(du.user_id, {
          type: 'weekly_recap',
          title: recap.headline,
          body: recap.narrative,
          data: { route: '/notifications' },
          dedupeKey: `weekly_recap:${du.user_id}:${todayStr}`,
        }).catch(() => null);
        if (res?.notification) dispatched += 1;
      }
    }
  }

  const receipts = await processPendingPushReceipts();
  return { dispatched, receipts };
}

let notifyCronTask = null;

export function startNotificationCron() {
  if (notifyCronTask) return notifyCronTask;
  notifyCronTask = cron.schedule('0 9,19 * * *', async () => {
    try {
      const out = await runScheduledNotifications();
      logger.info(out, 'Notification cron sweep finished');
    } catch (err) {
      logger.error({ err }, 'Notification cron sweep failed');
    }
  });
  return notifyCronTask;
}

export function stopNotificationCron() {
  if (notifyCronTask) {
    notifyCronTask.stop();
    notifyCronTask = null;
  }
}
