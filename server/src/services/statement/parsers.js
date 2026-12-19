import crypto from 'node:crypto';
import { roundMoney } from '../../utils/money.js';

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const KNOWN_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'SBI',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'IndusInd Bank',
  'Yes Bank',
  'IDFC First Bank',
  'Federal Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'Canara Bank',
  'Union Bank',
  'Standard Chartered',
  'HSBC',
  'Citibank',
  'RBL Bank',
  'AU Small Finance Bank',
];

function isValidCalendarDate(year, month, day) {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function toIsoDate(year, month, day) {
  const yyyy = String(year).padStart(4, '0');
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeTwoDigitYear(yy) {
  const num = Number(yy);
  return num >= 70 ? 1900 + num : 2000 + num;
}

/**
 * Parse Indian & ISO bank statement date formats into YYYY-MM-DD.
 * Supports YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY,
 * DD-MMM-YY, DD-MMM-YYYY, DD MMM YYYY, and DD MMM (with hintYear).
 * @param {string} raw
 * @param {number} [hintYear]
 * @returns {string | null}
 */
export function parseStatementDate(raw, hintYear = new Date().getUTCFullYear()) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/,/g, ' ').replace(/\s+/g, ' ');

  // ISO YYYY-MM-DD or YYYY/MM/DD
  let m = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    return isValidCalendarDate(year, month, day) ? toIsoDate(year, month, day) : null;
  }

  // Numeric DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY, DD-MM-YY
  m = cleaned.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = m[3].length === 2 ? normalizeTwoDigitYear(m[3]) : Number(m[3]);
    return isValidCalendarDate(year, month, day) ? toIsoDate(year, month, day) : null;
  }

  // Alpha month: DD-MMM-YY, DD MMM YYYY, DD/MMM/YYYY
  m = cleaned.match(/^(\d{1,2})[\s/\-]([A-Za-z]{3,9})[\s/\-](\d{2}|\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = MONTHS[m[2].toLowerCase()];
    const year = m[3].length === 2 ? normalizeTwoDigitYear(m[3]) : Number(m[3]);
    if (!month) return null;
    return isValidCalendarDate(year, month, day) ? toIsoDate(year, month, day) : null;
  }

  // Short alpha month without year: DD MMM
  m = cleaned.match(/^(\d{1,2})[\s/\-]([A-Za-z]{3,9})$/);
  if (m) {
    const day = Number(m[1]);
    const month = MONTHS[m[2].toLowerCase()];
    if (!month) return null;
    return isValidCalendarDate(hintYear, month, day) ? toIsoDate(hintYear, month, day) : null;
  }

  return null;
}

/**
 * Parse Indian currency / amount strings with lakh commas, Rs./₹/INR, parentheses,
 * +/- signs, and Dr/Cr suffixes.
 * @param {string|number} raw
 * @returns {{ amount: number, directionHint: 'debit' | 'credit' | null } | null}
 */
export function parseStatementAmount(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw === 0) return null;
    return {
      amount: roundMoney(Math.abs(raw)),
      directionHint: raw < 0 ? 'debit' : null,
    };
  }
  if (!raw || typeof raw !== 'string') return null;

  let text = raw.trim();
  if (!text) return null;

  let directionHint = null;
  if (/\b(dr|debit)\b\.?$/i.test(text) || /^(dr|debit)\b/i.test(text)) {
    directionHint = 'debit';
  } else if (/\b(cr|credit)\b\.?$/i.test(text) || /^(cr|credit)\b/i.test(text)) {
    directionHint = 'credit';
  }

  text = text
    .replace(/\b(dr|cr|debit|credit)\b\.?/gi, '')
    .replace(/(₹|rs\.?|inr)/gi, '')
    .trim();

  if (/^\(.*\)$/.test(text)) {
    directionHint = directionHint || 'debit';
    text = text.slice(1, -1).trim();
  }

  if (text.startsWith('-')) {
    directionHint = directionHint || 'debit';
    text = text.slice(1).trim();
  } else if (text.startsWith('+')) {
    directionHint = directionHint || 'credit';
    text = text.slice(1).trim();
  }

  if (text.endsWith('-')) {
    directionHint = directionHint || 'debit';
    text = text.slice(0, -1).trim();
  }

  // Strip Indian lakh/thousand commas & spaces
  const normalized = text.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,4})?$/.test(normalized)) {
    return null;
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;

  return {
    amount: roundMoney(num),
    directionHint,
  };
}

/**
 * Identify opening/closing balance lines, page footers, and header noise that must not become transactions.
 * @param {string} line
 * @returns {boolean}
 */
export function isSummaryOrNoiseLine(line) {
  if (!line || typeof line !== 'string') return true;
  const trimmed = line.trim();
  if (trimmed.length < 4) return true;

  const noisePatterns = [
    /^[-=_*.\s|]{4,}$/,
    /\b(opening|closing|brought\s*forward|carried\s*forward|b\/f|c\/f)\s*(balance|bal)?\b/i,
    /\b(total\s+(debits?|credits?|withdrawals?|deposits?)|statement\s+summary|grand\s+total)\b/i,
    /\bpage\s+\d+\s*(of|\/)\s*\d+\b/i,
    /\b(account\s*(?:no|number|holder)|a\/c\s*(?:no|number)|statement\s+period|ifsc\s*:|micr\s*:|currency\s*:)\b/i,
    /^(?:hdfc|icici|sbi|state\s+bank|axis|kotak).*statement\b/i,
    /^(date|txn\s*date|value\s*date)\s+.*(narration|particulars|description|amount|debit|withdrawal|credit|deposit|balance)/i,
    /^(end\s+of\s+statement|this\s+is\s+a\s+computer\s+generated|generated\s+on)/i,
  ];

  return noisePatterns.some((re) => re.test(trimmed));
}

/**
 * Compute deterministic dedupe hash for a transaction.
 * @param {{ occurredOn: string, amount: number, direction: string, description: string, occurrence?: number }} tx
 * @returns {string}
 */
export function computeExternalHash({ occurredOn, amount, direction, description, occurrence = 1 }) {
  const normDesc = String(description || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 120);
  const payload = `${occurredOn}|${Number(amount).toFixed(2)}|${direction}|${normDesc}|${occurrence}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

const DATE_PREFIX_RE =
  /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{1,2}[\s/\-][A-Za-z]{3,9}[\s/\-]\d{2,4})\b/;

const TRAILING_AMOUNT_TOKEN_RE =
  /(?:(?:₹|rs\.?|inr)\s*)?(?:\(\s*\d[\d,]*(?:\.\d{1,2})?\s*\)|[-+]?\d[\d,]*(?:\.\d{1,2})?)(?:\s*(?:dr|cr))?/gi;

/**
 * Extract statement metadata (bank name, last 4 digits, period, opening & closing balance) from page text.
 * @param {string[]} pageTexts
 */
export function extractStatementMetadata(pageTexts) {
  const fullText = (pageTexts || []).join('\n');
  let bankName = null;
  for (const candidate of KNOWN_BANKS) {
    if (new RegExp(`\\b${candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(fullText)) {
      bankName = candidate === 'SBI' ? 'State Bank of India' : candidate;
      break;
    }
  }

  let accountLast4 = null;
  const acctMatch = fullText.match(
    /(?:account\s*(?:no|number|#)|a\/c\s*(?:no|number)?)[\s:.\-]*[xX*\d]{2,14}(\d{4})\b/i
  );
  if (acctMatch) {
    accountLast4 = acctMatch[1];
  }

  let periodStart = null;
  let periodEnd = null;
  const periodMatch = fullText.match(
    /(?:statement\s+period|period|from)\s*[:\-]?\s*(\d{1,2}[/.\-\s](?:[A-Za-z]{3,9}|\d{1,2})[/.\-\s]\d{2,4})\s*(?:to|-|through)\s*(\d{1,2}[/.\-\s](?:[A-Za-z]{3,9}|\d{1,2})[/.\-\s]\d{2,4})/i
  );
  if (periodMatch) {
    periodStart = parseStatementDate(periodMatch[1]);
    periodEnd = parseStatementDate(periodMatch[2]);
  }

  let openingBalance = null;
  const openMatch = fullText.match(
    /(?:opening|brought\s*forward|b\/f)\s*(?:balance|bal)?\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (openMatch) {
    openingBalance = parseStatementAmount(openMatch[1])?.amount ?? null;
  }

  let closingBalance = null;
  const closeMatch = fullText.match(
    /(?:closing|carried\s*forward|c\/f|ending)\s*(?:balance|bal)?\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (closeMatch) {
    closingBalance = parseStatementAmount(closeMatch[1])?.amount ?? null;
  }

  return {
    bankName,
    accountLast4,
    periodStart,
    periodEnd,
    openingBalance,
    closingBalance,
  };
}

function inferDirectionFromDescription(description) {
  const text = String(description || '');
  if (
    /\b(salary|payroll|credited|credit|cashback|refund|reversal|rev-|interest\s+paid|int\.pd|dividend|reimbursement|deposit)\b/i.test(
      text
    ) ||
    /\/cr\b|\bcr\//i.test(text)
  ) {
    return 'credit';
  }
  return 'debit';
}

function extractTrailingNumbers(text) {
  const matches = [];
  let match;
  TRAILING_AMOUNT_TOKEN_RE.lastIndex = 0;
  while ((match = TRAILING_AMOUNT_TOKEN_RE.exec(text)) !== null) {
    const token = match[0].trim();
    // Skip bare 4+ digit reference ids with no decimal unless it has comma/currency/Dr/Cr
    const hasFormatting = /[.,₹]|rs|inr|dr|cr|\(|\)/i.test(token);
    const digitsOnly = token.replace(/[^\d]/g, '');
    if (!hasFormatting && digitsOnly.length > 6) continue;
    const parsed = parseStatementAmount(token);
    if (parsed) {
      matches.push({
        raw: token,
        index: match.index,
        end: match.index + match[0].length,
        ...parsed,
      });
    }
  }
  return matches;
}

/**
 * Deterministic multi-format Indian bank statement parser used alongside or as fallback to LLM extraction.
 * @param {string[]} pageTexts
 */
export function parseTextTransactionsDeterministic(pageTexts) {
  const meta = extractStatementMetadata(pageTexts);
  const hintYear = meta.periodEnd
    ? Number(meta.periodEnd.slice(0, 4))
    : new Date().getUTCFullYear();

  // Merge wrapped continuation lines per page onto the preceding date-started line
  // only when the previous row hasn't already terminated with a decimal amount.
  const logicalRows = [];
  for (const pageText of pageTexts || []) {
    const pageLines = String(pageText || '')
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    let activeRowIdx = -1;
    for (const line of pageLines) {
      if (isSummaryOrNoiseLine(line)) {
        activeRowIdx = -1;
        continue;
      }
      if (DATE_PREFIX_RE.test(line)) {
        logicalRows.push(line);
        activeRowIdx = logicalRows.length - 1;
      } else if (activeRowIdx >= 0) {
        const prev = logicalRows[activeRowIdx];
        const alreadyEndedWithMoney = /\d[\d,]*\.\d{2}(?:\s*(?:dr|cr))?$/i.test(prev);
        if (
          !alreadyEndedWithMoney &&
          prev.length < 260 &&
          !/^(note|important|summary|terms|registered\s+office)/i.test(line)
        ) {
          logicalRows[activeRowIdx] = `${prev} ${line}`;
        } else {
          activeRowIdx = -1;
        }
      }
    }
  }

  let prevBalance = meta.openingBalance;
  const parsedRows = [];

  for (const row of logicalRows) {
    const dateMatch = row.match(DATE_PREFIX_RE);
    if (!dateMatch) continue;

    const occurredOn = parseStatementDate(dateMatch[1], hintYear);
    if (!occurredOn) continue;

    let rest = row.slice(dateMatch[0].length).trim();
    // Optional second Value Date column right after txn date
    const secondDateMatch = rest.match(DATE_PREFIX_RE);
    if (secondDateMatch && parseStatementDate(secondDateMatch[1], hintYear)) {
      rest = rest.slice(secondDateMatch[0].length).trim();
    }

    const nums = extractTrailingNumbers(rest);
    if (nums.length === 0) continue;

    // Pick trailing amount tokens that sit at the numeric end of the row
    let amountEntry = null;
    let runningBalance = null;
    let descEndIndex = rest.length;

    if (nums.length >= 2) {
      const last = nums[nums.length - 1];
      const secondLast = nums[nums.length - 2];
      // Treat last token as running balance if it's near the end and secondLast looks like txn amount
      if (last.end >= rest.length - 8) {
        runningBalance = last.amount;
        amountEntry = secondLast;
        descEndIndex = secondLast.index;
      } else {
        amountEntry = last;
        descEndIndex = last.index;
      }
    } else {
      amountEntry = nums[0];
      descEndIndex = amountEntry.index;
    }

    const description = rest
      .slice(0, descEndIndex)
      .replace(/[-|]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!description || isSummaryOrNoiseLine(description)) continue;

    let direction = amountEntry.directionHint;
    if (!direction && prevBalance !== null && runningBalance !== null) {
      const diffDebit = Math.abs(prevBalance - amountEntry.amount - runningBalance);
      const diffCredit = Math.abs(prevBalance + amountEntry.amount - runningBalance);
      if (diffDebit < 1 && diffCredit >= 1) {
        direction = 'debit';
      } else if (diffCredit < 1 && diffDebit >= 1) {
        direction = 'credit';
      }
    }

    if (!direction) {
      direction = inferDirectionFromDescription(description);
    }

    if (runningBalance !== null) {
      prevBalance = runningBalance;
    }

    parsedRows.push({
      occurredOn,
      description,
      amount: amountEntry.amount,
      direction,
      runningBalance,
      rawLine: row.slice(0, 320),
    });
  }

  return {
    meta,
    transactions: parsedRows,
  };
}
