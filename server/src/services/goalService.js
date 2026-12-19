import { query, withTransaction } from '../db/pool.js';
import { AppError } from '../utils/errors.js';
import { formatPgDate, roundMoney } from '../utils/money.js';
import { onFinancialMutation } from './spendingAlerts.js';

function computeGoalMetrics(targetAmount, currentAmount, targetDate, monthlyContribution) {
  const target = roundMoney(targetAmount);
  const current = roundMoney(currentAmount);
  const remaining = Math.max(0, roundMoney(target - current));
  const progress = target > 0 ? Math.min(1, Math.round((current / target) * 1000) / 1000) : 0;

  let monthsLeft = null;
  let monthlyNeeded = null;
  if (targetDate) {
    const dStr = formatPgDate(targetDate);
    if (dStr) {
      const [y, m, d] = dStr.split('-').map(Number);
      const targetDt = new Date(Date.UTC(y, m - 1, d));
      const now = new Date();
      const diffMonths =
        (targetDt.getUTCFullYear() - now.getUTCFullYear()) * 12 +
        (targetDt.getUTCMonth() - now.getUTCMonth()) +
        (targetDt.getUTCDate() >= now.getUTCDate() ? 0 : -1);
      monthsLeft = Math.max(1, diffMonths);
      monthlyNeeded = remaining > 0 ? roundMoney(remaining / monthsLeft) : 0;
    }
  }

  const contrib = roundMoney(monthlyContribution || 0);
  const onTrack =
    remaining <= 0
      ? true
      : monthlyNeeded !== null
        ? contrib >= monthlyNeeded
        : contrib > 0;

  return {
    remainingAmount: remaining,
    progress,
    monthsLeft,
    monthlyNeeded,
    onTrack,
  };
}

export function formatGoal(row) {
  const targetAmount = Number(row.target_amount);
  const currentAmount = Number(row.current_amount ?? 0);
  const targetDate = formatPgDate(row.target_date);
  const monthlyContribution = Number(row.monthly_contribution ?? 0);
  const metrics = computeGoalMetrics(targetAmount, currentAmount, targetDate, monthlyContribution);

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon || '🎯',
    color: row.color || '#3FA66B',
    targetAmount,
    currentAmount,
    targetDate,
    monthlyContribution,
    priority: row.priority,
    status: row.status,
    completedAt: row.completed_at || null,
    ...metrics,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatContribution(row) {
  return {
    id: row.id,
    goalId: row.goal_id,
    amount: roundMoney(row.amount),
    note: row.note || '',
    contributedOn: formatPgDate(row.contributed_on),
    createdAt: row.created_at,
  };
}

export async function listGoals(userId, { limit, offset }) {
  const [rowsRes, countRes] = await Promise.all([
    query(
      'SELECT * FROM goals WHERE user_id = $1 ORDER BY (status = \'completed\') ASC, priority ASC, created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset]
    ),
    query('SELECT COUNT(*)::int AS total FROM goals WHERE user_id = $1', [userId]),
  ]);

  return {
    items: rowsRes.rows.map(formatGoal),
    total: countRes.rows[0]?.total ?? 0,
  };
}

export async function getGoalWithContributions(userId, id) {
  const [goalRes, contribRes] = await Promise.all([
    query('SELECT * FROM goals WHERE id = $1 AND user_id = $2 LIMIT 1', [id, userId]),
    query(
      'SELECT * FROM goal_contributions WHERE goal_id = $1 AND user_id = $2 ORDER BY contributed_on DESC, created_at DESC LIMIT 30',
      [id, userId]
    ),
  ]);
  if (!goalRes.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Goal not found' });
  }
  return {
    goal: formatGoal(goalRes.rows[0]),
    contributions: contribRes.rows.map(formatContribution),
  };
}

export async function createGoal(userId, payload) {
  const starting = roundMoney(payload.currentAmount ?? 0);
  const target = roundMoney(payload.targetAmount);
  const isAlreadyComplete = starting >= target;

  const res = await query(
    `INSERT INTO goals (
      user_id, name, icon, color, target_amount, current_amount, target_date, monthly_contribution, priority, status, completed_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING *`,
    [
      userId,
      payload.name,
      payload.icon || '🎯',
      payload.color || '#3FA66B',
      target,
      starting,
      payload.targetDate ?? null,
      payload.monthlyContribution ?? 0,
      payload.priority ?? 1,
      isAlreadyComplete ? 'completed' : 'active',
      isAlreadyComplete ? new Date() : null,
    ]
  );

  await onFinancialMutation({ userId, entity: 'goal', action: 'create' });
  return formatGoal(res.rows[0]);
}

export async function updateGoal(userId, id, payload) {
  const curRes = await query('SELECT * FROM goals WHERE id = $1 AND user_id = $2 LIMIT 1', [id, userId]);
  const cur = curRes.rows[0];
  if (!cur) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Goal not found' });
  }

  const fieldMap = {
    name: 'name',
    icon: 'icon',
    color: 'color',
    targetAmount: 'target_amount',
    currentAmount: 'current_amount',
    targetDate: 'target_date',
    monthlyContribution: 'monthly_contribution',
    priority: 'priority',
    status: 'status',
  };

  const setClauses = [];
  const values = [];
  for (const [k, col] of Object.entries(fieldMap)) {
    if (payload[k] !== undefined) {
      values.push(payload[k]);
      setClauses.push(`${col} = $${values.length}`);
    }
  }

  const nextTarget = roundMoney(payload.targetAmount !== undefined ? payload.targetAmount : cur.target_amount);
  const nextCurrent = roundMoney(payload.currentAmount !== undefined ? payload.currentAmount : cur.current_amount);

  if (payload.status === 'completed' || nextCurrent >= nextTarget) {
    if (payload.status === undefined) {
      values.push('completed');
      setClauses.push(`status = $${values.length}`);
    }
    setClauses.push('completed_at = COALESCE(completed_at, now())');
  } else if (payload.status === 'active') {
    setClauses.push('completed_at = NULL');
  }

  values.push(id, userId);
  const res = await query(
    `UPDATE goals SET ${setClauses.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING *`,
    values
  );

  await onFinancialMutation({ userId, entity: 'goal', action: 'update' });
  return formatGoal(res.rows[0]);
}

export async function deleteGoal(userId, id) {
  const res = await query('DELETE FROM goals WHERE id = $1 AND user_id = $2 RETURNING id', [
    id,
    userId,
  ]);
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Goal not found' });
  }
  await onFinancialMutation({ userId, entity: 'goal', action: 'delete' });
  return { deleted: true, id };
}

/**
 * Add (positive) or withdraw (negative) a goal contribution atomically,
 * compute milestone crossings (25, 50, 75, 100), and stamp completed_at when reached.
 */
export async function addGoalContribution(userId, goalId, payload) {
  const result = await withTransaction(async (client) => {
    const goalRes = await client.query(
      'SELECT * FROM goals WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [goalId, userId]
    );
    const goalRow = goalRes.rows[0];
    if (!goalRow) {
      throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Goal not found' });
    }

    const oldAmount = roundMoney(goalRow.current_amount);
    const targetAmount = roundMoney(goalRow.target_amount);
    const delta = roundMoney(payload.amount);
    const newAmount = roundMoney(Math.max(0, oldAmount + delta));

    if (delta < 0 && oldAmount + delta < 0) {
      throw new AppError({
        statusCode: 400,
        code: 'INSUFFICIENT_GOAL_BALANCE',
        message: 'Withdrawal exceeds the amount currently saved in this goal.',
      });
    }

    const contribDate = payload.contributedOn || formatPgDate(new Date());
    const insContrib = await client.query(
      `INSERT INTO goal_contributions (goal_id, user_id, amount, note, contributed_on)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [goalId, userId, delta, payload.note || null, contribDate]
    );

    const isCompleted = newAmount >= targetAmount;
    const nextStatus = isCompleted ? 'completed' : goalRow.status === 'completed' ? 'active' : goalRow.status;

    const updGoal = await client.query(
      `UPDATE goals
       SET current_amount = $1,
           status = $2,
           completed_at = CASE WHEN $3 THEN COALESCE(completed_at, now()) ELSE NULL END,
           updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [newAmount, nextStatus, isCompleted, goalId, userId]
    );

    const oldPct = targetAmount > 0 ? (oldAmount / targetAmount) * 100 : 0;
    const newPct = targetAmount > 0 ? (newAmount / targetAmount) * 100 : 0;
    let milestoneHit = null;
    for (const m of [100, 75, 50, 25]) {
      if (oldPct < m && newPct >= m) {
        milestoneHit = m;
        break;
      }
    }

    const recentContribs = await client.query(
      'SELECT * FROM goal_contributions WHERE goal_id = $1 AND user_id = $2 ORDER BY contributed_on DESC, created_at DESC LIMIT 20',
      [goalId, userId]
    );

    return {
      goal: formatGoal(updGoal.rows[0]),
      contribution: formatContribution(insContrib.rows[0]),
      milestoneHit,
      contributions: recentContribs.rows.map(formatContribution),
    };
  });

  await onFinancialMutation({ userId, entity: 'goal', action: 'contribute' });
  return result;
}
