const CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
};

/**
 * Resolve display symbol for an ISO currency code.
 * @param {string} [currency='INR']
 * @returns {string}
 */
export function getCurrencySymbol(currency = 'INR') {
  const code = String(currency || 'INR').toUpperCase();
  return CURRENCY_SYMBOLS[code] || `${code} `;
}

/**
 * Pure-JS Indian digit grouping fallback when Intl.NumberFormat is unavailable.
 * @param {number} absValue
 * @param {number} decimals
 * @returns {string}
 */
function formatIndianFallback(absValue, decimals) {
  const fixed = absValue.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  if (intPart.length <= 3) {
    return decimals > 0 ? `${intPart}.${decPart}` : intPart;
  }
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const joined = `${groupedRest},${lastThree}`;
  return decimals > 0 ? `${joined}.${decPart}` : joined;
}

/**
 * Format compact Indian currency strings (e.g. ₹1.2L, ₹12.4K, ₹1.5Cr).
 * @param {number} amount
 * @param {string} symbol
 * @param {boolean} showSign
 * @returns {string}
 */
function formatCompactIndian(amount, symbol, showSign) {
  const sign = amount < 0 ? '-' : showSign && amount > 0 ? '+' : '';
  const abs = Math.abs(amount);

  const trimDecimal = (val) => val.toFixed(1).replace(/\.0$/, '');

  if (abs >= 10000000) {
    return `${sign}${symbol}${trimDecimal(abs / 10000000)}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}${symbol}${trimDecimal(abs / 100000)}L`;
  }
  if (abs >= 1000) {
    return `${sign}${symbol}${trimDecimal(abs / 1000)}K`;
  }
  return `${sign}${symbol}${Math.round(abs)}`;
}

/**
 * Format a numeric money amount with locale grouping and optional compact units.
 * Uses Indian digit grouping ('en-IN') when currency is 'INR'.
 * @param {number | string} rawAmount
 * @param {Object} [options]
 * @param {string} [options.currency='INR']
 * @param {boolean} [options.compact=false]
 * @param {boolean} [options.showSign=false]
 * @param {number} [options.decimals]
 * @returns {string}
 */
export function formatCurrency(rawAmount, optionsOrCurrency = {}, maybeOptions = {}) {
  const opts =
    typeof optionsOrCurrency === 'string'
      ? { ...maybeOptions, currency: optionsOrCurrency }
      : optionsOrCurrency || {};
  const { currency = 'INR', compact = false, showSign = false, decimals } = opts;
  const code = String(currency || 'INR').toUpperCase();
  const numeric = typeof rawAmount === 'string' ? Number(rawAmount.replace(/,/g, '')) : Number(rawAmount);
  const amount = Number.isFinite(numeric) ? numeric : 0;
  const symbol = getCurrencySymbol(code);

  if (compact) {
    if (code === 'INR') {
      return formatCompactIndian(amount, symbol, showSign);
    }
    try {
      const sign = amount > 0 && showSign ? '+' : '';
      const formatted = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(amount);
      return `${sign}${formatted}`;
    } catch {
      return formatCompactIndian(amount, symbol, showSign);
    }
  }

  const resolvedDecimals =
    typeof decimals === 'number' ? decimals : Number.isInteger(amount) ? 0 : 2;
  const sign = amount < 0 ? '-' : showSign && amount > 0 ? '+' : '';
  const abs = Math.abs(amount);

  try {
    const locale = code === 'INR' ? 'en-IN' : 'en-US';
    const numberText = new Intl.NumberFormat(locale, {
      minimumFractionDigits: resolvedDecimals,
      maximumFractionDigits: resolvedDecimals,
    }).format(abs);
    return `${sign}${symbol}${numberText}`;
  } catch {
    const fallbackText =
      code === 'INR'
        ? formatIndianFallback(abs, resolvedDecimals)
        : abs.toFixed(resolvedDecimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${sign}${symbol}${fallbackText}`;
  }
}
