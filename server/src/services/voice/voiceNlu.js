const EN_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const HI_WORDS = {
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  solah: 16,
  satrah: 17,
  atharah: 18,
  unnis: 19,
  bees: 20,
  bis: 20,
  pachis: 25,
  pachees: 25,
  tees: 30,
  chalis: 40,
  chaalis: 40,
  pachas: 50,
  pachaas: 50,
  saath: 60,
  sath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  dedh: 1.5,
  dhai: 2.5,
  aadha: 0.5,
  adha: 0.5,
};

const UNIT_MULTIPLIERS = {
  hundred: 100,
  sau: 100,
  k: 1000,
  thousand: 1000,
  hazaar: 1000,
  hajar: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  l: 100000,
  crore: 10000000,
  crores: 10000000,
  cr: 10000000,
};

/**
 * Parse an English, Hinglish, or numeric Indian money expression into a number.
 * Supports 60k, 1.2 lakh, 1.5 crore, "sixty thousand", "ek lakh", "pachas hazaar", "dedh lakh", etc.
 * @param {string} phrase
 * @returns {number | null}
 */
export function parseSpokenAmount(phrase) {
  if (typeof phrase === 'number') {
    return Number.isFinite(phrase) && phrase > 0 ? Math.round(phrase) : null;
  }
  if (!phrase || typeof phrase !== 'string') return null;

  let text = phrase
    .toLowerCase()
    .replace(/₹|rs\.?|inr|rupees?|rupaiye|rupaye/gi, ' ')
    .replace(/(\d[\d,]*\.?\d*)\s*(k|lakh|lakhs|lac|lacs|crore|crores|cr|hazaar|hajar|thousand)\b/gi, '$1 $2')
    .replace(/,/g, '')
    .replace(/-/g, ' ')
    .replace(/\band\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return null;

  // Direct numeric + optional single multiplier fast path
  const direct = text.match(/^(\d+(?:\.\d+)?)\s*(k|thousand|hazaar|hajar|lakh|lakhs|lac|lacs|l|crore|crores|cr)?$/i);
  if (direct) {
    const base = Number(direct[1]);
    const mult = direct[2] ? UNIT_MULTIPLIERS[direct[2].toLowerCase()] || 1 : 1;
    const total = base * mult;
    return Number.isFinite(total) && total > 0 ? Math.round(total) : null;
  }

  const tokens = text.split(' ').filter(Boolean);
  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (const tok of tokens) {
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      current += Number(tok);
      matchedAny = true;
      continue;
    }
    if (EN_WORDS[tok] !== undefined) {
      current += EN_WORDS[tok];
      matchedAny = true;
      continue;
    }
    if (HI_WORDS[tok] !== undefined) {
      current += HI_WORDS[tok];
      matchedAny = true;
      continue;
    }
    const mult = UNIT_MULTIPLIERS[tok];
    if (mult !== undefined) {
      matchedAny = true;
      if (mult === 100) {
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * mult;
        current = 0;
      }
    }
  }

  if (!matchedAny) return null;
  const finalAmount = Math.round(total + current);
  return Number.isFinite(finalAmount) && finalAmount > 0 ? finalAmount : null;
}

const AMOUNT_EXPR_RE =
  /(?:₹\s*|rs\.?\s*|inr\s*)?(?:\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|hazaar|hajar|lakhs?|lacs?|crores?|cr)?\b|(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|aath|nau|das|bees|bis|pachis|pachees|tees|chalis|pachas|pachaas|saath|sath|sattar|assi|nabbe|dedh|dhai|aadha|adha)(?:\s+(?:and\s+)?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|sau|thousand|hazaar|hajar|lakhs?|lacs?|crores?|cr))+))/gi;

/**
 * Find all spoken/numeric monetary amounts in an utterance with their character spans.
 * @param {string} transcript
 * @returns {Array<{ raw: string, amount: number, index: number, end: number }>}
 */
export function findSpokenAmounts(transcript) {
  const results = [];
  if (!transcript || typeof transcript !== 'string') return results;
  AMOUNT_EXPR_RE.lastIndex = 0;
  let match;
  while ((match = AMOUNT_EXPR_RE.exec(transcript)) !== null) {
    const raw = match[0].trim();
    if (!raw) continue;
    // Skip bare age numbers when right next to age phrases (handled separately)
    const parsed = parseSpokenAmount(raw);
    if (parsed && parsed > 0) {
      results.push({
        raw,
        amount: parsed,
        index: match.index,
        end: match.index + match[0].length,
      });
    }
  }
  return results;
}

export function classifyUserIntent(transcript) {
  const t = String(transcript || '').trim().toLowerCase();
  if (!t) return 'empty';

  const correctionRe = /\b(no\b|nope|nahi|nhi|actually|correction|make\s+it|change\s+it|update\s+it|galat|karo|not\s+\d)/i;
  if (correctionRe.test(t) && findSpokenAmounts(t).length > 0) {
    return 'correction';
  }

  const confirmRe = /^(?:yes|yeah|yep|yup|right|correct|sure|ok|okay|haan|ha|han|sahi|theek\s*hai|thik\s*hai|bilkul|confirm|sounds\s+good)\b[!.? ]*$/i;
  if (confirmRe.test(t)) return 'confirm';

  const skipRe = /\b(skip|pata\s*nahi|don'?t\s*know|not\s*sure|no\s*idea|pass|next|chhodo|chodo|rehne\s*do|none|nothing|koi\s*nahi)\b/i;
  if (skipRe.test(t) && findSpokenAmounts(t).length === 0) {
    return 'skip';
  }

  return 'answer';
}

function mapAgeToRange(ageNum) {
  if (!Number.isFinite(ageNum) || ageNum < 14 || ageNum > 95) return null;
  if (ageNum <= 24) return '18-24';
  if (ageNum <= 34) return '25-34';
  if (ageNum <= 44) return '35-44';
  if (ageNum <= 54) return '45-54';
  return '55+';
}

function extractAgeRange(text) {
  const explicitRange = text.match(/\b(18-24|25-34|35-44|45-54|55\+)\b/);
  if (explicitRange) return explicitRange[1];

  const ageMatch =
    text.match(/\b(?:i am|i'm|age\s*(?:is)?|umar|meri\s+umar)\s*(\d{2})\b/i) ||
    text.match(/\b(\d{2})\s*(?:years?\s*old|yrs|saal)\b/i);
  if (ageMatch) {
    return mapAgeToRange(Number(ageMatch[1]));
  }
  return null;
}

function extractEmploymentAndOccupation(text) {
  let employmentStatus = null;
  let occupation = null;

  if (/\b(salaried|full[\s-]*time\s*job|job\s*karta|naukri|work\s+at|employee)\b/i.test(text)) {
    employmentStatus = 'salaried';
  } else if (/\b(freelanc|consultant|contract|gig)\b/i.test(text)) {
    employmentStatus = 'freelancer';
  } else if (/\b(self[\s-]*employed|independent\s*practice)\b/i.test(text)) {
    employmentStatus = 'self_employed';
  } else if (/\b(business\s*owner|own\s*business|startup|founder|shop|dukaan)\b/i.test(text)) {
    employmentStatus = 'business_owner';
  } else if (/\b(student|college|university|studying|padhai)\b/i.test(text)) {
    employmentStatus = 'student';
  } else if (/\b(between\s*jobs|unemployed|job\s*hunting|looking\s*for\s*(?:a\s*)?job)\b/i.test(text)) {
    employmentStatus = 'unemployed';
  } else if (/\b(retired|pension)\b/i.test(text)) {
    employmentStatus = 'retired';
  }

  const occMatch = text.match(
    /\b(?:work\s+as\s+(?:an?\s+)?|i'?m\s+(?:an?\s+)?|i\s+am\s+(?:an?\s+)?|occupation\s+is\s+)([a-z][a-z\s]{2,35}?)(?:\s+(?:and|earning|with|getting|at|in|aged?)\b|[,.]|$)/i
  );
  if (occMatch) {
    const candidate = occMatch[1].trim();
    if (!/^(salaried|freelancer|student|retired|years|old|\d+)/i.test(candidate)) {
      occupation = candidate
        .split(' ')
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      if (!employmentStatus) employmentStatus = 'salaried';
    }
  }

  if (!occupation) {
    const titleMatch = text.match(
      /\b(software\s+engineer|software\s+developer|product\s+designer|product\s+manager|data\s+analyst|chartered\s+accountant|doctor|teacher|professor|consultant|architect|marketer|nurse|lawyer|designer|developer|engineer|manager|accountant)\b/i
    );
    if (titleMatch) {
      occupation = titleMatch[1]
        .split(/\s+/)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      if (!employmentStatus) employmentStatus = 'salaried';
    }
  }

  return { employmentStatus, occupation };
}

function closestAmountInClause(clause, keywordRe) {
  const match = clause.match(keywordRe);
  if (!match) return null;
  const after = clause.slice(match.index);
  const afterAmounts = findSpokenAmounts(after);
  if (afterAmounts.length > 0 && afterAmounts[0].index < 45) {
    return afterAmounts[0].amount;
  }
  const before = clause.slice(Math.max(0, match.index - 45), match.index);
  const beforeAmounts = findSpokenAmounts(before);
  if (beforeAmounts.length > 0) {
    return beforeAmounts[beforeAmounts.length - 1].amount;
  }
  return null;
}

/**
 * Deterministic multi-fact extractor for Indian English & Hinglish onboarding utterances.
 * Handles multi-fact sentences, corrections, Indian lakh/crore/k units, and topic context.
 * @param {{ transcript: string, activeTopic?: string, pendingConfirmation?: any }} params
 */
export function extractOnboardingFactsDeterministic({
  transcript,
  activeTopic = 'about',
  pendingConfirmation = null,
}) {
  const text = String(transcript || '').trim();
  const intent = classifyUserIntent(text);
  const extracted = {};

  if (intent === 'empty') {
    return { intent, extracted };
  }

  // Handle pure correction like "no, make it 16k" against pendingConfirmation
  const allAmounts = findSpokenAmounts(text);
  if (intent === 'correction' && pendingConfirmation && allAmounts.length === 1) {
    const correctedVal = allAmounts[0].amount;
    if (pendingConfirmation.field === 'primaryIncome') {
      extracted.primaryIncome = {
        amount: correctedVal,
        frequency: pendingConfirmation.frequency || 'monthly',
        type: 'salary',
      };
      return { intent, extracted };
    }
    if (pendingConfirmation.field === 'housing' || pendingConfirmation.field === 'expense') {
      const catKey = pendingConfirmation.categoryKey || 'housing';
      extracted.expenseEstimates = { [catKey]: correctedVal };
      return { intent, extracted };
    }
    if (pendingConfirmation.field === 'currentSavings') {
      extracted.currentSavings = correctedVal;
      return { intent, extracted };
    }
    if (pendingConfirmation.field === 'debt') {
      extracted.hasDebt = true;
      extracted.debts = [{ name: 'Loan EMI', monthlyPayment: correctedVal, balance: 0 }];
      return { intent, extracted };
    }
  }

  // Name extraction if asked or introduced
  const nameMatch = text.match(/\b(?:my\s+name\s+is|i'?m|mera\s+naam)\s+([A-Z][a-z]{1,25}(?:\s+[A-Z][a-z]{1,25})?)/);
  if (nameMatch && !/^(Salaried|Freelancer|Student|Retired|Software|Product)/i.test(nameMatch[1])) {
    extracted.name = nameMatch[1].trim();
  }

  const ageRange = extractAgeRange(text);
  if (ageRange) extracted.ageRange = ageRange;

  const { employmentStatus, occupation } = extractEmploymentAndOccupation(text);
  if (employmentStatus) extracted.employmentStatus = employmentStatus;
  if (occupation) extracted.occupation = occupation;

  // Split multi-fact sentences cleanly on commas, "and", "aur", "plus", "while"
  const clauses = text.split(/[,;]|\b(?:and|aur|plus|also)\b/i).map((c) => c.trim()).filter(Boolean);

  const expenseEstimates = {};
  const debts = [];

  for (const clause of clauses) {
    // Income
    const incomeVal = closestAmountInClause(
      clause,
      /\b(earn|earning|income|salary|paycheck|take\s*home|kamata|kamati|milta|milti|kamaai|ctc)\b/i
    );
    if (incomeVal) {
      const isYearly = /\b(year|yearly|annum|annual|ctc|package|per\s*year|saal)\b/i.test(clause);
      extracted.primaryIncome = {
        amount: isYearly ? Math.round(incomeVal / 12) : incomeVal,
        frequency: 'monthly',
        type: /\bfreelance\b/i.test(clause) ? 'freelance' : 'salary',
        name: 'Primary Paycheck',
      };
    }

    // Rent / Housing
    const rentVal = closestAmountInClause(clause, /\b(rent|housing|kiraya|flat|room|pg)\b/i);
    if (rentVal) expenseEstimates.housing = rentVal;

    // Groceries
    const grocVal = closestAmountInClause(clause, /\b(grocer|kirana|ration|blinkit|zepto|food|khana)\b/i);
    if (grocVal) expenseEstimates.groceries = grocVal;

    // Transport
    const transVal = closestAmountInClause(clause, /\b(transport|commute|fuel|petrol|uber|ola|metro|cab)\b/i);
    if (transVal) expenseEstimates.transport = transVal;

    // Utilities & bills
    const utilVal = closestAmountInClause(clause, /\b(utilit|electricity|bijli|bill|bills|internet|wifi|phone|recharge)\b/i);
    if (utilVal) expenseEstimates.utilities = utilVal;

    // Subscriptions
    const subVal = closestAmountInClause(clause, /\b(subscription|netflix|spotify|prime|gym|ott)\b/i);
    if (subVal) expenseEstimates.subscriptions = subVal;

    // Savings
    const savVal = closestAmountInClause(clause, /\b(saving|savings|saved|bachat|bank\s*balance|cushion|emergency\s*fund|fd)\b/i);
    if (savVal !== null) extracted.currentSavings = savVal;

    // Debt / EMI
    const emiVal = closestAmountInClause(clause, /\b(emi|loan|karz|debt|credit\s*card|kist)\b/i);
    if (emiVal) {
      extracted.hasDebt = true;
      debts.push({
        name: /\bcard\b/i.test(clause) ? 'Credit Card' : 'Loan EMI',
        monthlyPayment: emiVal,
        balance: 0,
      });
    }
  }

  if (/\b(no\s+debt|no\s+emi|no\s+loan|debt\s*free|koi\s+loan\s+nahi|koi\s+emi\s+nahi)\b/i.test(text)) {
    extracted.hasDebt = false;
  }

  if (Object.keys(expenseEstimates).length > 0) {
    extracted.expenseEstimates = expenseEstimates;
  }
  if (debts.length > 0) {
    extracted.debts = debts;
  }

  // Contextual numeric answer when user gives just an amount to the current prompt (e.g. "60k" or "18 hazaar")
  if (
    allAmounts.length === 1 &&
    !extracted.primaryIncome &&
    !extracted.expenseEstimates &&
    extracted.currentSavings === undefined &&
    debts.length === 0 &&
    !ageRange
  ) {
    const val = allAmounts[0].amount;
    if (activeTopic === 'income') {
      const isYearly = /\b(year|yearly|annum|annual|ctc)\b/i.test(text);
      extracted.primaryIncome = {
        amount: isYearly ? Math.round(val / 12) : val,
        frequency: 'monthly',
        type: 'salary',
        name: 'Primary Paycheck',
      };
    } else if (activeTopic === 'expenses') {
      extracted.expenseEstimates = { housing: val };
    } else if (activeTopic === 'savings') {
      extracted.currentSavings = val;
    } else if (activeTopic === 'debt') {
      extracted.hasDebt = true;
      extracted.debts = [{ name: 'Loan EMI', monthlyPayment: val, balance: 0 }];
    }
  }

  // Goals extraction
  const goals = [];
  if (/\b(save\s+more|build\s+saving|emergency|bachat|cushion)\b/i.test(text)) goals.push('build_savings');
  if (/\b(reduce\s+spend|cut\s+spend|impulse|overspend|kharch\s+kam)\b/i.test(text)) goals.push('reduce_spending');
  if (/\b(manage\s+expense|budget|track\s+expense|hisaab)\b/i.test(text)) goals.push('manage_expenses');
  if (/\b(reduce\s+debt|pay\s*off\s*loan|clear\s*emi|debt\s*free)\b/i.test(text)) goals.push('reduce_debt');
  if (/\b(buy\s+a|major\s+purchase|house|home|car|bike|trip|wedding|laptop|vacation)\b/i.test(text)) {
    goals.push('major_purchase');
  }
  if (/\b(wellness|peace\s+of\s+mind|clarity|overall)\b/i.test(text)) goals.push('financial_wellness');
  if (goals.length > 0) extracted.goalsSelected = Array.from(new Set(goals));

  // Challenges extraction
  const challenges = [];
  if (/\b(hard\s+to\s+save|difficulty\s+saving|can'?t\s+save|bachat\s+nahi)\b/i.test(text)) {
    challenges.push('Difficulty saving');
  }
  if (/\b(spend\s+more|overspend|spending\s+too\s+much|zyada\s+kharch)\b/i.test(text)) {
    challenges.push('Spending more than planned');
  }
  if (/\b(allocate|where\s+money\s+goes|salary\s+disappears|pata\s+nahi\s+chalta)\b/i.test(text)) {
    challenges.push('No idea how to allocate my paycheck');
  }
  if (/\b(manage\s+expense|track\s+bills)\b/i.test(text)) {
    challenges.push('Hard to manage expenses');
  }
  if (/\b(no\s+plan|clear\s+plan|clueless)\b/i.test(text)) {
    challenges.push('No clear financial plan');
  }
  if (challenges.length > 0) extracted.challenges = Array.from(new Set(challenges));

  return { intent, extracted };
}
