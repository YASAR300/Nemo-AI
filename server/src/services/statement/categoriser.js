const EXPENSE_RULES = [
  {
    slug: 'dining',
    confidence: 0.96,
    patterns: [
      /\b(swiggy|zomato|eatclub|magicpin|box8|faasos|behrouz|oven\s*story|starbucks|blue\s*tokai|third\s*wave|mcdonald|kfc|domino|pizza\s*hut|burger\s*king|subway|barista|cafe\s*coffee|haldiram|bikanervala|saravana|biryani|restaurant|coffee|bakery|dhaba|bistro|chai)\b/i,
    ],
  },
  {
    slug: 'groceries',
    confidence: 0.95,
    patterns: [
      /\b(blinkit|zepto|instamart|swiggy\s*instamart|bigbasket|bbnow|dmart|d-mart|reliance\s*fresh|reliance\s*smart|jiomart|nature'?s\s*basket|spencer'?s|more\s*supermarket|star\s*bazaar|grocer|supermarket|dairy|mother\s*dairy|amul|country\s*delight|milk|kirana|fruits|vegetables)\b/i,
    ],
  },
  {
    slug: 'subscriptions',
    confidence: 0.95,
    patterns: [
      /\b(netflix|spotify|amazon\s*prime|prime\s*video|youtube\s*premium|hotstar|jiohotstar|jiocinema|sonyliv|zee5|apple\.com\/bill|apple\s*services|icloud|chatgpt|openai|claude|anthropic|google\s*one|google\s*storage|cult\.?fit|anytime\s*fitness|gold'?s\s*gym|notion|canva|adobe|microsoft\s*365|linkedin\s*premium)\b/i,
    ],
  },
  {
    slug: 'transport',
    confidence: 0.94,
    patterns: [
      /\b(uber|ola\b|rapido|namma\s*yatri|blusmart|meru|dmrc|metro\s*rail|bmrc|irctc|indian\s*oil|iocl|hpcl|bpcl|bharat\s*petroleum|shell\s*india|nayara|petrol|diesel|fuel|fastag|nhai\s*toll|parking|cab|auto\s*rickshaw)\b/i,
    ],
  },
  {
    slug: 'utilities',
    confidence: 0.94,
    patterns: [
      /\b(bescom|tata\s*power|adani\s*electricity|msedcl|mahavitaran|bses|torrent\s*power|tangedco|cesc|jio\s*(?:fiber|postpaid|recharge)?|airtel|bharti\s*airtel|vodafone|vi\s*postpaid|bsnl|act\s*fibernet|hathway|mahanagar\s*gas|indraprastha\s*gas|igl|indane|hp\s*gas|bharatgas|piped\s*gas|electricity|water\s*bill|broadband|dth|tata\s*play|recharge|postpaid|utility|billdesk|bbps)\b/i,
    ],
  },
  {
    slug: 'housing',
    confidence: 0.93,
    patterns: [
      /\b(rent|house\s*rent|flat\s*rent|nobroker|magicbricks|housing\.com|mygate|nobrokerhood|apnacomplex|society\s*maint|maintenance\s*charges|landlord|lease|pg\s*rent|hostel\s*fee|brokerage)\b/i,
    ],
  },
  {
    slug: 'emi_debt',
    confidence: 0.94,
    patterns: [
      /\b(emi|loan\s*repayment|home\s*loan|car\s*loan|personal\s*loan|bajaj\s*finserv|bajaj\s*finance|cred\s*club|cred\s*pay|credit\s*card\s*bill|cc\s*payment|hdfc\s*card|icici\s*card|sbi\s*card|axis\s*card|slice|simpl|lazypay|kreditbee|navi\s*finserv)\b/i,
    ],
  },
  {
    slug: 'health',
    confidence: 0.92,
    patterns: [
      /\b(apollo\s*(?:pharmacy|hospital|clinic)?|pharmeasy|1mg|tata\s*1mg|netmeds|medplus|practo|dr\s*lal\s*path|thyrocare|metropolis|manipal\s*hospital|fortis|max\s*healthcare|clinic|hospital|pharmacy|chemist|medical|dental|diagnostic|health\s*insurance)\b/i,
    ],
  },
  {
    slug: 'shopping',
    confidence: 0.9,
    patterns: [
      /\b(amazon(?!\s*prime)|flipkart|myntra|ajio|nykaa|meesho|tata\s*cliq|decathlon|ikea|croma|reliance\s*digital|vijay\s*sales|zara|h&m|uniqlo|westside|pantaloons|lifestyle|firstcry|lenskart|titan)\b/i,
    ],
  },
  {
    slug: 'entertainment',
    confidence: 0.9,
    patterns: [
      /\b(bookmyshow|pvr|inox|cinepolis|miraj\s*cinema|playstation|xbox|steam|nintendo|wonderla|imagica|bowling|concert|eventbrite|paytm\s*insider)\b/i,
    ],
  },
  {
    slug: 'travel',
    confidence: 0.9,
    patterns: [
      /\b(makemytrip|goibibo|cleartrip|easemytrip|yatra|indigo|6e|air\s*india|vistara|akasa|spicejet|redbus|abhibus|airbnb|oyo|booking\.com|agoda|taj\s*hotel|marriott|hyatt|train\s*ticket|flight)\b/i,
    ],
  },
  {
    slug: 'education',
    confidence: 0.9,
    patterns: [
      /\b(udemy|coursera|unacademy|scaler|upgrad|physics\s*wallah|allen|aakash|tuition|school\s*fee|college\s*fee|university|exam\s*fee|kindle|crossword|books)\b/i,
    ],
  },
  {
    slug: 'family_gifts',
    confidence: 0.86,
    patterns: [
      /\b(ferns\s*n\s*petals|fnp|igp|archies|gift|donation|charity|ketto|milaap|temple|family\s*support|mom|dad|parents)\b/i,
    ],
  },
];

const INCOME_RULES = [
  {
    slug: 'salary',
    confidence: 0.96,
    patterns: [
      /\b(salary|sal\s*cr|payroll|monthly\s*pay|stipend|wages|neft.*sal|ach.*sal|emp\s*pay)\b/i,
    ],
  },
  {
    slug: 'refunds',
    confidence: 0.94,
    patterns: [
      /\b(refund|cashback|reversal|rev-|cred\s*cashback|reward\s*credit|failed\s*txn\s*rev|chargeback)\b/i,
    ],
  },
  {
    slug: 'investments',
    confidence: 0.93,
    patterns: [
      /\b(dividend|interest\s*paid|int\.?\s*pd|quarterly\s*int|fd\s*interest|rd\s*maturity|zerodha|groww|kuvera|coin|mutual\s*fund|redemption|cams|kfintech)\b/i,
    ],
  },
  {
    slug: 'freelance',
    confidence: 0.9,
    patterns: [
      /\b(upwork|fiverr|toptal|deel|remote\.com|consulting|freelance|retainer|wise\s*transfer)\b/i,
    ],
  },
  {
    slug: 'business',
    confidence: 0.89,
    patterns: [
      /\b(razorpay|stripe|cashfree|payu|merchant\s*settlement|settlement|payout|b2b\s*invoice|client\s*payment)\b/i,
    ],
  },
];

/**
 * Extract a clean human-readable merchant/payee name from raw Indian bank narration.
 * @param {string} description
 * @returns {string}
 */
export function extractMerchant(description) {
  let text = String(description || '').trim();
  if (!text) return 'Unknown';

  // UPI/DR/123456789/SWIGGY/YESB/swiggy@ybl -> extract readable merchant token
  if (/^(upi|imps|neft|rtgs|pos|ach|nach)[\/\-:\s]/i.test(text)) {
    const parts = text
      .split(/[\/\-|]+/)
      .map((p) => p.trim())
      .filter((p) => {
        if (!p || p.length < 2) return false;
        if (/^(upi|imps|neft|rtgs|pos|ach|nach|dr|cr|p2m|p2a|pay|in|okicici|okhdfcbank|oksbi|ybl|ibl|axl)$/i.test(p)) {
          return false;
        }
        if (/^\d{5,}$/.test(p)) return false;
        if (/^[a-z0-9.\-_]+@[a-z0-9]+$/i.test(p)) return false;
        if (/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p)) return false; // IFSC
        return true;
      });
    if (parts.length > 0) {
      text = parts[0];
    }
  }

  // Strip trailing card/ref codes
  text = text
    .replace(/\b(?:ref|utr|txn|rrn)[\s:#\-]*[a-z0-9]+\b/gi, '')
    .replace(/\b\d{6,}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return 'Bank Transaction';

  return text
    .slice(0, 60)
    .split(' ')
    .map((w) => (w.length > 2 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w))
    .join(' ');
}

/**
 * Deterministically categorise a single transaction using merchant/narration rules.
 * @param {{ description: string, merchant?: string, direction: 'debit'|'credit' }} tx
 * @param {Map<string, { id: string, slug: string, type: string }>} categoriesBySlug
 * @returns {{ categorySlug: string, categoryId: string | null, confidence: number, matchedBy: 'rule'|'fallback', merchant: string }}
 */
export function categoriseByRules(tx, categoriesBySlug) {
  const merchant = tx.merchant || extractMerchant(tx.description);
  const haystack = `${tx.description || ''} ${merchant}`;
  const isCredit = tx.direction === 'credit';
  const rules = isCredit ? INCOME_RULES : EXPENSE_RULES;

  for (const rule of rules) {
    if (rule.patterns.some((re) => re.test(haystack))) {
      const cat = categoriesBySlug?.get(rule.slug);
      return {
        categorySlug: rule.slug,
        categoryId: cat?.id || null,
        confidence: rule.confidence,
        matchedBy: 'rule',
        merchant,
      };
    }
  }

  // Secondary check: sometimes an expense refund matches dining/shopping brand or rent matches transfer
  if (isCredit) {
    const fallbackSlug = 'other_income';
    return {
      categorySlug: fallbackSlug,
      categoryId: categoriesBySlug?.get(fallbackSlug)?.id || null,
      confidence: 0.45,
      matchedBy: 'fallback',
      merchant,
    };
  }

  const fallbackSlug = 'other_expense';
  return {
    categorySlug: fallbackSlug,
    categoryId: categoriesBySlug?.get(fallbackSlug)?.id || null,
    confidence: 0.42,
    matchedBy: 'fallback',
    merchant,
  };
}

/**
 * Detect recurring bills & subscriptions inside a statement's transactions.
 * Flags both known subscription/housing/utility/EMI patterns and repeated same-merchant
 * transactions with similar amounts (~monthly or biweekly cadence).
 * @param {Array<{ merchant: string, description: string, amount: number, occurredOn: string, categorySlug: string, direction: string }>} transactions
 * @returns {Set<number>} Indices of recurring transactions
 */
export function detectRecurringIndices(transactions) {
  const recurring = new Set();
  const byMerchant = new Map();

  transactions.forEach((tx, idx) => {
    const slug = tx.categorySlug;
    if (
      tx.direction === 'debit' &&
      (slug === 'subscriptions' ||
        slug === 'housing' ||
        slug === 'emi_debt' ||
        /\b(sip|mutual\s*fund|netflix|spotify|prime|youtube|hotstar|icloud|chatgpt|openai|rent|emi|broadband|postpaid|electricity|gym|cult)\b/i.test(
          `${tx.merchant} ${tx.description}`
        ))
    ) {
      recurring.add(idx);
    }

    const key = String(tx.merchant || tx.description || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 24);
    if (!key) return;
    if (!byMerchant.has(key)) byMerchant.set(key, []);
    byMerchant.get(key).push({ idx, amount: Number(tx.amount), occurredOn: tx.occurredOn });
  });

  for (const group of byMerchant.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const daysDiff =
        (Date.parse(`${curr.occurredOn}T00:00:00Z`) - Date.parse(`${prev.occurredOn}T00:00:00Z`)) /
        86400000;
      const ratio = Math.abs(curr.amount - prev.amount) / Math.max(prev.amount, 1);
      if (daysDiff >= 12 && daysDiff <= 35 && ratio <= 0.15) {
        recurring.add(prev.idx);
        recurring.add(curr.idx);
      }
    }
  }

  return recurring;
}
