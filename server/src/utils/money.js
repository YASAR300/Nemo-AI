const MONTHLY_MULTIPLIERS = {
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
 * @param {'weekly'|'biweekly'|'monthly'|'quarterly'|'yearly'|'irregular'} frequency
 * @returns {number}
 */
export function toMonthlyAmount(amount, frequency = 'monthly') {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const multiplier = MONTHLY_MULTIPLIERS[frequency] ?? 1;
  return roundMoney(num * multiplier);
}
