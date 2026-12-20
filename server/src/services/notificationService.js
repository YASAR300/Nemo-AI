import { Expo } from 'expo-server-sdk';
import { logger } from '../config/logger.js';
import { query } from '../db/pool.js';
import { AppError } from '../utils/errors.js';

const expo = new Expo();
const pendingTicketIds = [];

export function formatNotificationPrefs(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    enabled: row.enabled ?? true,
    budgetAlerts: row.budget_alerts ?? true,
    billReminders: row.bill_reminders ?? true,
    paydayCheckins: row.payday_checkins ?? true,
    goalMilestones: row.goal_milestones ?? true,
    weeklyDigest: row.weekly_digest ?? true,
    monthlyBudgetReminder: row.monthly_budget_reminder ?? true,
    goalReminderFrequency: row.goal_reminder_frequency || 'weekly',
    monthlySummary: row.monthly_summary ?? true,
    dailyCheckin: row.daily_checkin ?? false,
    dailyCheckinTime: row.daily_checkin_time || '21:00',
    alertThresholdPct: Number(row.alert_threshold_pct ?? 80),
    statementReady: row.statement_ready ?? true,
    quietHoursStart: row.quiet_hours_start ? String(row.quiet_hours_start).slice(0, 5) : null,
    quietHoursEnd: row.quiet_hours_end ? String(row.quiet_hours_end).slice(0, 5) : null,
    updatedAt: row.updated_at,
  };
}

export function formatNotification(row) {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data || {},
    readAt: row.read_at,
    isRead: Boolean(row.read_at),
    sentAt: row.sent_at,
    createdAt: row.created_at,
  };
}

function isInQuietHours(prefs, now = new Date()) {
  if (!prefs?.quietHoursStart || !prefs?.quietHoursEnd) return false;
  const [sh, sm] = prefs.quietHoursStart.split(':').map(Number);
  const [eh, em] = prefs.quietHoursEnd.split(':').map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(eh)) return false;

  const curMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + (sm || 0);
  const endMins = eh * 60 + (em || 0);

  if (startMins <= endMins) {
    return curMins >= startMins && curMins < endMins;
  }
  return curMins >= startMins || curMins < endMins;
}

export function isNotificationTypeEnabled(prefs, type) {
  if (!prefs) return true;
  if (prefs.enabled === false) return false;
  switch (type) {
    case 'budget_alert':
      return prefs.budgetAlerts !== false;
    case 'bill_reminder':
      return prefs.billReminders !== false;
    case 'payday_checkin':
      return prefs.paydayCheckins !== false;
    case 'goal_milestone':
      return prefs.goalMilestones !== false;
    case 'goal_reminder':
      return prefs.goalReminderFrequency !== 'off';
    case 'weekly_digest':
    case 'weekly_recap':
      return prefs.weeklyDigest !== false;
    case 'monthly_budget_reminder':
      return prefs.monthlyBudgetReminder !== false;
    case 'monthly_summary':
      return prefs.monthlySummary !== false;
    case 'daily_checkin':
      return prefs.dailyCheckin === true;
    case 'statement_ready':
      return prefs.statementReady !== false;
    default:
      return true;
  }
}

function channelForType(type) {
  if (type === 'budget_alert' || type === 'statement_ready') return 'nemo-alerts';
  if (type === 'weekly_digest' || type === 'weekly_recap' || type === 'monthly_summary') {
    return 'nemo-summaries';
  }
  return 'nemo-reminders';
}

export async function getPreferences(userId) {
  await query(
    `INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await query('SELECT * FROM notification_prefs WHERE user_id = $1 LIMIT 1', [userId]);
  return { preferences: formatNotificationPrefs(res.rows[0]) };
}

export async function updatePreferences(userId, payload) {
  await query(
    `INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );

  const map = {
    enabled: 'enabled',
    budgetAlerts: 'budget_alerts',
    billReminders: 'bill_reminders',
    paydayCheckins: 'payday_checkins',
    goalMilestones: 'goal_milestones',
    weeklyDigest: 'weekly_digest',
    monthlyBudgetReminder: 'monthly_budget_reminder',
    goalReminderFrequency: 'goal_reminder_frequency',
    monthlySummary: 'monthly_summary',
    dailyCheckin: 'daily_checkin',
    dailyCheckinTime: 'daily_checkin_time',
    alertThresholdPct: 'alert_threshold_pct',
    statementReady: 'statement_ready',
    quietHoursStart: 'quiet_hours_start',
    quietHoursEnd: 'quiet_hours_end',
  };

  const sets = [];
  const values = [];
  for (const [k, col] of Object.entries(map)) {
    if (payload[k] !== undefined) {
      values.push(payload[k]);
      sets.push(`${col} = $${values.length}`);
    }
  }

  if (sets.length > 0) {
    values.push(userId);
    await query(
      `UPDATE notification_prefs SET ${sets.join(', ')}, updated_at = now() WHERE user_id = $${values.length}`,
      values
    );
  }

  return getPreferences(userId);
}

export async function registerPushToken(userId, { expoPushToken, platform, deviceName }) {
  if (!Expo.isExpoPushToken(expoPushToken)) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_PUSH_TOKEN',
      message: 'Token is not a valid Expo push token.',
    });
  }

  await query(
    `INSERT INTO push_tokens (user_id, expo_push_token, platform, device_name, is_active, last_used_at)
     VALUES ($1, $2, $3, $4, true, now())
     ON CONFLICT (expo_push_token)
     DO UPDATE SET
       user_id = EXCLUDED.user_id,
       platform = EXCLUDED.platform,
       device_name = COALESCE(EXCLUDED.device_name, push_tokens.device_name),
       is_active = true,
       last_used_at = now(),
       updated_at = now()`,
    [userId, expoPushToken, platform || 'android', deviceName || null]
  );

  return { registered: true };
}

export async function unregisterPushToken(userId, { expoPushToken }) {
  if (expoPushToken) {
    await query(
      'UPDATE push_tokens SET is_active = false, updated_at = now() WHERE user_id = $1 AND expo_push_token = $2',
      [userId, expoPushToken]
    );
  } else {
    await query(
      'UPDATE push_tokens SET is_active = false, updated_at = now() WHERE user_id = $1',
      [userId]
    );
  }
  return { unregistered: true };
}

export async function listNotifications(userId, { limit = 40 } = {}) {
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT *
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, Math.min(100, Math.max(1, Number(limit) || 40))]
    ),
    query(
      'SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND read_at IS NULL',
      [userId]
    ),
  ]);

  return {
    items: rowsRes.rows.map(formatNotification),
    unreadCount: Number(countRes.rows[0]?.unread || 0),
  };
}

export async function markNotificationRead(userId, id) {
  const res = await query(
    `UPDATE notifications
     SET read_at = COALESCE(read_at, now())
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [id, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Notification not found' });
  }
  return { notification: formatNotification(res.rows[0]) };
}

export async function markAllNotificationsRead(userId) {
  await query(
    'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
    [userId]
  );
  return { markedAllRead: true };
}

export async function deleteNotification(userId, id) {
  const res = await query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Notification not found' });
  }
  return { deleted: true, id };
}

/**
 * Persist notification row (with optional dedupeKey) and dispatch remote Expo push
 * when preferences permit and not inside quiet hours.
 */
export async function dispatchNotification(
  userId,
  { type, title, body, data = {}, dedupeKey = null, bypassPrefs = false }
) {
  const { preferences } = await getPreferences(userId);
  if (!bypassPrefs && !isNotificationTypeEnabled(preferences, type)) {
    return { skipped: true, reason: 'disabled_by_preference' };
  }

  let row = null;
  if (dedupeKey) {
    const ins = await query(
      `INSERT INTO notifications (user_id, type, title, body, data, dedupe_key)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
       RETURNING *`,
      [userId, type, title, body, JSON.stringify(data || {}), dedupeKey]
    );
    row = ins.rows[0];
    if (!row) {
      return { skipped: true, reason: 'deduplicated' };
    }
  } else {
    const ins = await query(
      `INSERT INTO notifications (user_id, type, title, body, data)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING *`,
      [userId, type, title, body, JSON.stringify(data || {})]
    );
    row = ins.rows[0];
  }

  if (!bypassPrefs && isInQuietHours(preferences)) {
    return { notification: formatNotification(row), pushSent: false, reason: 'quiet_hours' };
  }

  const tokensRes = await query(
    'SELECT expo_push_token FROM push_tokens WHERE user_id = $1 AND is_active = true',
    [userId]
  );

  const messages = [];
  for (const t of tokensRes.rows) {
    if (!Expo.isExpoPushToken(t.expo_push_token)) continue;
    messages.push({
      to: t.expo_push_token,
      sound: 'default',
      title,
      body,
      data: { ...(data || {}), notificationId: row.id, type },
      channelId: channelForType(type),
    });
  }

  let ticketsCount = 0;
  if (messages.length > 0) {
    try {
      const chunks = expo.chunkPushNotifications(messages);
      for (const chunk of chunks) {
        const tickets = await expo.sendPushNotificationsAsync(chunk);
        for (const ticket of tickets) {
          if (ticket.status === 'ok' && ticket.id) {
            pendingTicketIds.push(ticket.id);
            ticketsCount += 1;
          } else if (ticket.details?.error === 'DeviceNotRegistered') {
            await query(
              'UPDATE push_tokens SET is_active = false WHERE user_id = $1',
              [userId]
            ).catch(() => {});
          }
        }
      }
      await query('UPDATE notifications SET sent_at = now() WHERE id = $1', [row.id]);
    } catch (err) {
      logger.warn({ err, userId, type }, 'Expo push dispatch failed softly');
    }
  }

  return { notification: formatNotification(row), pushSent: ticketsCount > 0 };
}

export async function processPendingPushReceipts() {
  if (pendingTicketIds.length === 0) return { checked: 0 };
  const batch = pendingTicketIds.splice(0, 100);
  let errorCount = 0;
  try {
    const chunks = expo.chunkPushNotificationReceiptIds(batch);
    for (const chunk of chunks) {
      const receipts = await expo.getPushNotificationReceiptsAsync(chunk);
      for (const receipt of Object.values(receipts)) {
        if (receipt.status === 'error') {
          errorCount += 1;
          logger.warn({ receipt }, 'Expo push receipt reported error');
        }
      }
    }
  } catch (err) {
    logger.warn({ err }, 'Push receipt check failed softly');
  }
  return { checked: batch.length, errorCount };
}

export async function sendTestNotification(userId) {
  return dispatchNotification(userId, {
    type: 'system',
    title: 'Nemo says hi!',
    body: 'Notifications are wired up cleanly. Budget alerts and goal nudges will arrive right here.',
    data: { route: '/notifications' },
    bypassPrefs: true,
  });
}
