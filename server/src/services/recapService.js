import { query } from '../db/pool.js';
import { formatPgDate, roundMoney } from '../utils/money.js';
import { callFastUtilityLlm } from './ai/llmAdapter.js';

/**
 * Generate a grounded weekly Nemo recap from real PostgreSQL aggregates only.
 */
export async function generateWeeklyRecap(userId) {
  const now = new Date();
  const weekEnd = formatPgDate(now);
  const weekStartDate = new Date(now.getTime() - 6 * 86400000);
  const weekStart = formatPgDate(weekStartDate);
  const prevEndDate = new Date(weekStartDate.getTime() - 86400000);
  const prevEnd = formatPgDate(prevEndDate);
  const prevStart = formatPgDate(new Date(prevEndDate.getTime() - 6 * 86400000));

  const [userRes, txRes, topCatRes, goalsRes] = await Promise.all([
    query(
      `SELECT u.full_name, p.currency
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [userId]
    ),
    query(
      `SELECT
         COALESCE(SUM(amount) FILTER (WHERE type = 'expense' AND occurred_on BETWEEN $2 AND $3), 0) AS week_spent,
         COALESCE(SUM(amount) FILTER (WHERE type = 'income' AND occurred_on BETWEEN $2 AND $3), 0) AS week_income,
         COALESCE(SUM(amount) FILTER (WHERE type = 'expense' AND occurred_on BETWEEN $4 AND $5), 0) AS prev_week_spent,
         COUNT(*) FILTER (WHERE type = 'expense' AND occurred_on BETWEEN $2 AND $3)::int AS tx_count
       FROM transactions
       WHERE user_id = $1 AND excluded = false`,
      [userId, weekStart, weekEnd, prevStart, prevEnd]
    ),
    query(
      `SELECT c.name, COALESCE(SUM(t.amount), 0) AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.excluded = false
         AND t.type = 'expense'
         AND t.occurred_on BETWEEN $2 AND $3
       GROUP BY c.name
       ORDER BY total DESC
       LIMIT 3`,
      [userId, weekStart, weekEnd]
    ),
    query(
      `SELECT name, current_amount, target_amount
       FROM goals
       WHERE user_id = $1 AND status = 'active'
       ORDER BY updated_at DESC
       LIMIT 2`,
      [userId]
    ),
  ]);

  const user = userRes.rows[0] || {};
  const firstName = String(user.full_name || '').trim().split(/\s+/)[0] || 'there';
  const currency = user.currency || 'INR';
  const statsRow = txRes.rows[0] || {};

  const weekSpent = roundMoney(statsRow.week_spent);
  const weekIncome = roundMoney(statsRow.week_income);
  const prevWeekSpent = roundMoney(statsRow.prev_week_spent);
  const txCount = Number(statsRow.tx_count || 0);
  const topCategories = topCatRes.rows.map((r) => ({
    name: r.name,
    amount: roundMoney(r.total),
  }));
  const activeGoals = goalsRes.rows.map((g) => ({
    name: g.name,
    currentAmount: roundMoney(g.current_amount),
    targetAmount: roundMoney(g.target_amount),
  }));

  let deltaPct = null;
  if (prevWeekSpent > 0) {
    deltaPct = Math.round(((weekSpent - prevWeekSpent) / prevWeekSpent) * 100);
  }

  let headline =
    txCount === 0
      ? 'A quiet week on the books'
      : deltaPct !== null && deltaPct <= -10
        ? `Weekly spend dropped ${Math.abs(deltaPct)}%`
        : deltaPct !== null && deltaPct >= 15
          ? `Spending ticked up ${deltaPct}% this week`
          : `You logged ₹${weekSpent.toLocaleString('en-IN')} across ${txCount} expenses`;

  let narrative =
    txCount === 0
      ? `Hey ${firstName}, no expenses were logged between ${weekStart} and ${weekEnd}. Drop in a few entries or a statement when ready!`
      : `Hey ${firstName}, over the past 7 days you spent ₹${weekSpent.toLocaleString('en-IN')} across ${txCount} transactions${topCategories[0] ? `, led by ${topCategories[0].name} (₹${topCategories[0].amount.toLocaleString('en-IN')})` : ''}.`;

  if (txCount > 0) {
    try {
      const llmText = await callFastUtilityLlm({
        systemPrompt:
          'Write a crisp, warm 2-sentence weekly money recap grounded ONLY in the JSON numbers below. Never invent any numbers. Keep it practical and concise.',
        userPrompt: JSON.stringify({
          firstName,
          currency,
          period: `${weekStart} to ${weekEnd}`,
          weekSpent,
          weekIncome,
          prevWeekSpent,
          deltaPct,
          txCount,
          topCategories,
          activeGoals,
        }),
        expectJson: false,
        maxTokens: 160,
      });
      if (llmText && llmText.length >= 20) {
        narrative = llmText;
      }
    } catch {
      // Deterministic grounded fallback already prepared above
    }
  }

  return {
    periodStart: weekStart,
    periodEnd: weekEnd,
    currency,
    metrics: {
      weekSpent,
      weekIncome,
      prevWeekSpent,
      deltaPct,
      txCount,
      topCategories,
      activeGoals,
    },
    headline,
    narrative,
    generatedAt: new Date().toISOString(),
  };
}
