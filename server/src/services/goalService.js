import { query } from '../db/pool.js';
import { AppError } from '../utils/errors.js';

export function formatGoal(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon || 'target',
    color: row.color || '#3FA66B',
    targetAmount: Number(row.target_amount),
    currentAmount: Number(row.current_amount ?? 0),
    targetDate: row.target_date,
    monthlyContribution: Number(row.monthly_contribution ?? 0),
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listGoals(userId, { limit, offset }) {
  const [rowsRes, countRes] = await Promise.all([
    query(
      'SELECT * FROM goals WHERE user_id = $1 ORDER BY priority ASC, created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset]
    ),
    query('SELECT COUNT(*)::int AS total FROM goals WHERE user_id = $1', [userId]),
  ]);

  return {
    items: rowsRes.rows.map(formatGoal),
    total: countRes.rows[0]?.total ?? 0,
  };
}

export async function createGoal(userId, payload) {
  const res = await query(
    `INSERT INTO goals (
      user_id, name, icon, color, target_amount, current_amount, target_date, monthly_contribution, priority
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *`,
    [
      userId,
      payload.name,
      payload.icon || 'target',
      payload.color || '#3FA66B',
      payload.targetAmount,
      payload.currentAmount ?? 0,
      payload.targetDate ?? null,
      payload.monthlyContribution ?? 0,
      payload.priority ?? 1,
    ]
  );

  return formatGoal(res.rows[0]);
}

export async function updateGoal(userId, id, payload) {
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

  values.push(id, userId);
  const res = await query(
    `UPDATE goals SET ${setClauses.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING *`,
    values
  );

  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Goal not found' });
  }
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
  return { deleted: true, id };
}
