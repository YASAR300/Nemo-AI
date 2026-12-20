import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNotification,
  formatNotificationPrefs,
  isNotificationTypeEnabled,
} from '../src/services/notificationService.js';

test('formatNotificationPrefs normalizes quiet hours and Step 11 toggles', () => {
  const prefs = formatNotificationPrefs({
    id: '11111111-1111-1111-1111-111111111111',
    user_id: '22222222-2222-2222-2222-222222222222',
    enabled: true,
    budget_alerts: true,
    bill_reminders: false,
    payday_checkins: true,
    goal_milestones: true,
    weekly_digest: true,
    monthly_budget_reminder: true,
    goal_reminder_frequency: 'weekly',
    monthly_summary: true,
    daily_checkin: true,
    daily_checkin_time: '21:15',
    alert_threshold_pct: 75,
    statement_ready: true,
    quiet_hours_start: '22:30:00',
    quiet_hours_end: '07:00:00',
    updated_at: '2026-12-20T00:00:00Z',
  });

  assert.equal(prefs.alertThresholdPct, 75);
  assert.equal(prefs.dailyCheckinTime, '21:15');
  assert.equal(prefs.quietHoursStart, '22:30');
  assert.equal(prefs.quietHoursEnd, '07:00');
  assert.equal(isNotificationTypeEnabled(prefs, 'budget_alert'), true);
  assert.equal(isNotificationTypeEnabled(prefs, 'bill_reminder'), false);
  assert.equal(isNotificationTypeEnabled({ ...prefs, enabled: false }, 'budget_alert'), false);
  assert.equal(
    isNotificationTypeEnabled({ ...prefs, goalReminderFrequency: 'off' }, 'goal_reminder'),
    false
  );
});

test('formatNotification derives isRead cleanly from read_at', () => {
  const unread = formatNotification({
    id: '1',
    user_id: '2',
    type: 'budget_alert',
    title: 'Dining hit 80%',
    body: 'Careful!',
    data: { route: '/(tabs)/plan' },
    read_at: null,
    sent_at: null,
    created_at: '2026-12-20T10:00:00Z',
  });
  assert.equal(unread.isRead, false);

  const read = formatNotification({
    id: '1',
    user_id: '2',
    type: 'budget_alert',
    title: 'Dining hit 80%',
    body: 'Careful!',
    data: {},
    read_at: '2026-12-20T10:05:00Z',
    sent_at: null,
    created_at: '2026-12-20T10:00:00Z',
  });
  assert.equal(read.isRead, true);
});
