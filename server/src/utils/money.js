const MONTHLY_MULTIPLIERS = {
  one_time: 0,
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
  irregular: 0,
};

/**
 * Round a numeric value to 2 decimal places safely.
 * @param {number | string} value
 * @returns {number}
 */
export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Normalize an amount with a recurring frequency into its monthly equivalent.
 * @param {number | string} amount
 * @param {'one_time'|'weekly'|'biweekly'|'monthly'|'quarterly'|'yearly'|'irregular'} frequency
 * @returns {number}
 */
export function toMonthlyAmount(amount, frequency = 'monthly') {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const multiplier = MONTHLY_MULTIPLIERS[frequency] ?? 1;
  return roundMoney(num * multiplier);
}

/**
 * Format Date or PG value safely into YYYY-MM-DD using local calendar components.
 */
export function formatPgDate(val) {
  if (!val) return null;
  if (val instanceof Date) {
    const yyyy = String(val.getFullYear()).padStart(4, '0');
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).slice(0, 10);
}

/**
 * Advance a YYYY-MM-DD date string by one recurrence interval.
 */
export function advanceDateByFrequency(dateStr, frequency = 'monthly') {
  if (!dateStr || frequency === 'one_time' || frequency === 'irregular') return null;
  const base = String(dateStr).slice(0, 10);
  const [y, m, d] = base.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));

  switch (frequency) {
    case 'weekly':
      dt.setUTCDate(dt.getUTCDate() + 7);
      break;
    case 'biweekly':
      dt.setUTCDate(dt.getUTCDate() + 14);
      break;
    case 'quarterly': {
      const targetMonth = dt.getUTCMonth() + 3;
      const targetYear = dt.getUTCFullYear() + Math.floor(targetMonth / 12);
      const normMonth = targetMonth % 12;
      const lastDay = new Date(Date.UTC(targetYear, normMonth + 1, 0)).getUTCDate();
      return `${targetYear}-${String(normMonth + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
    }
    case 'yearly': {
      const targetYear = dt.getUTCFullYear() + 1;
      const lastDay = new Date(Date.UTC(targetYear, dt.getUTCMonth() + 1, 0)).getUTCDate();
      return `${targetYear}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
    }
    case 'monthly':
    default: {
      const targetMonth = dt.getUTCMonth() + 1;
      const targetYear = dt.getUTCFullYear() + Math.floor(targetMonth / 12);
      const normMonth = targetMonth % 12;
      const lastDay = new Date(Date.UTC(targetYear, normMonth + 1, 0)).getUTCDate();
      return `${targetYear}-${String(normMonth + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
    }
  }

  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}
