import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceDateByFrequency, roundMoney, toMonthlyAmount } from '../src/utils/money.js';
import { formatGoal } from '../src/services/goalService.js';

test('money helpers handle Step 9 frequencies and month-end date clamping', () => {
  assert.equal(toMonthlyAmount(12000, 'yearly'), 1000);
  assert.equal(toMonthlyAmount(1000, 'weekly'), roundMoney(1000 * (52 / 12)));
  assert.equal(toMonthlyAmount(5000, 'one_time'), 0);
  assert.equal(advanceDateByFrequency('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(advanceDateByFrequency('2026-03-01', 'weekly'), '2026-03-08');
  assert.equal(advanceDateByFrequency('2026-03-01', 'one_time'), null);
});

test('formatGoal computes progress, monthlyNeeded, onTrack, and completedAt', () => {
  const futureDate = new Date();
  futureDate.setMonth(futureDate.getMonth() + 4);
  const targetStr = futureDate.toISOString().slice(0, 10);

  const g = formatGoal({
    id: 'g-1',
    user_id: 'u-1',
    name: 'Laptop',
    target_amount: '40000',
    current_amount: '20000',
    target_date: targetStr,
    monthly_contribution: '6000',
    priority: 1,
    status: 'active',
    completed_at: null,
  });

  assert.equal(g.progress, 0.5);
  assert.equal(g.remainingAmount, 20000);
  assert.equal(g.onTrack, true);
  assert.ok(g.monthlyNeeded > 0);
});
