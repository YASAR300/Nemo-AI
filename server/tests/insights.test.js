import assert from 'node:assert/strict';
import test from 'node:test';
import { generateDashboardInsights } from '../src/services/insights.js';

test('generateDashboardInsights computes real-data alerts, streaks, and fallback cleanly', () => {
  const insights = generateDashboardInsights({
    month: '2026-03',
    currency: 'INR',
    income: { received: { amount: 85000 }, expected: { amount: 85000 } },
    expenses: { spent: { amount: 44000 }, upcomingCommitted: { amount: 0 } },
    safeToSpend: { amount: 36000 },
    categoryBreakdown: [
      { slug: 'housing', name: 'Housing & Rent', amount: 22000, share: 50 },
      { slug: 'dining', name: 'Dining & Coffee', amount: 12000, share: 27.3 },
    ],
    budget: {
      total: { amount: 40000 },
      categories: [
        { slug: 'dining', name: 'Dining & Coffee', allocated: 8000, spent: 12000, pct: 150, status: 'over' },
      ],
    },
    goals: [
      { id: 'g1', name: 'Emergency Fund', status: 'active', targetAmount: 100000, currentAmount: 80000, progress: 0.8, monthlyContribution: 5000 },
    ],
    subscriptions: { count: 2, monthlyTotal: 768 },
    monthTransactions: [
      { id: 't1', type: 'expense', amount: 500, merchant: 'Swiggy', occurredOn: '2026-03-02' },
      { id: 't2', type: 'expense', amount: 450, merchant: 'Uber', occurredOn: '2026-03-03' },
      { id: 't3', type: 'expense', amount: 600, merchant: 'Zomato', occurredOn: '2026-03-04' },
      { id: 't4', type: 'expense', amount: 22000, merchant: 'Rent', occurredOn: '2026-03-05' },
    ],
    prevMonthSpent: 55000,
    daysElapsed: 16,
    daysInMonth: 31,
  });

  const types = new Set(insights.map((i) => i.type));
  assert.equal(types.has('budget_over'), true);
  assert.equal(types.has('biggest_category'), true);
  assert.equal(types.has('month_delta'), true);
  assert.equal(types.has('leftover_health'), true);
  assert.equal(types.has('subscriptions'), true);
  assert.equal(types.has('large_transaction'), true);
  assert.equal(types.has('goal_pace'), true);
  assert.equal(types.has('no_spend_streak'), true);
});
