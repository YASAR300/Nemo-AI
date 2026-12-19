import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { roundMoney } from '../../utils/money.js';
import { callGroqChatJson, isGroqConfigured } from '../llm/groqClient.js';
import { getFinancialProfile } from '../profileService.js';
import { extractOnboardingFactsDeterministic } from './voiceNlu.js';

const TOPIC_ORDER = ['about', 'income', 'expenses', 'savings', 'goals', 'challenges'];

const ExtractedPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    ageRange: z.enum(['18-24', '25-34', '35-44', '45-54', '55+']).optional(),
    employmentStatus: z
      .enum([
        'salaried',
        'self_employed',
        'freelancer',
        'student',
        'business_owner',
        'unemployed',
        'retired',
        'other',
      ])
      .optional(),
    occupation: z.string().trim().max(120).optional(),
    primaryIncome: z
      .object({
        name: z.string().trim().max(120).optional(),
        type: z
          .enum(['salary', 'freelance', 'business', 'rental', 'dividend', 'bonus', 'other'])
          .optional(),
        amount: z.coerce.number().min(0).max(999999999999),
        frequency: z
          .enum(['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly', 'irregular'])
          .optional(),
      })
      .optional(),
    expenseEstimates: z
      .record(
        z.enum([
          'housing',
          'groceries',
          'transport',
          'utilities',
          'shopping',
          'entertainment',
          'subscriptions',
          'health',
          'other',
        ]),
        z.coerce.number().min(0).max(999999999999)
      )
      .optional(),
    currentSavings: z.coerce.number().min(0).max(999999999999).optional(),
    hasDebt: z.boolean().optional(),
    debts: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          balance: z.coerce.number().min(0).max(999999999999).default(0),
          monthlyPayment: z.coerce.number().min(0).max(999999999999).default(0),
          interestRate: z.coerce.number().min(0).max(100).nullable().optional(),
        })
      )
      .optional(),
    goalsSelected: z.array(z.string().trim().min(1).max(80)).optional(),
    challenges: z.array(z.string().trim().min(1).max(100)).optional(),
  })
  .default({});

const LlmVoiceTurnSchema = z.object({
  assistantText: z.string().trim().min(1).max(400),
  extracted: ExtractedPatchSchema,
  nextTopic: z
    .enum(['about', 'income', 'expenses', 'savings', 'goals', 'challenges', 'review'])
    .default('about'),
  needsConfirmation: z.boolean().default(false),
  done: z.boolean().default(false),
});

function isAnthropicConfigured() {
  const key = String(env.ANTHROPIC_API_KEY || '').trim();
  return Boolean(key && !key.startsWith('your_') && key.startsWith('sk-'));
}

function isLlmConfigured() {
  return isGroqConfigured() || isAnthropicConfigured();
}

function formatInrShort(val) {
  const num = Number(val || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} crore`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} lakh`;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function nextMissingTopic(fp, skippedSet) {
  const personal = fp.personal || {};
  const draft = fp.draft || {};
  const hasAbout = Boolean(personal.ageRange && personal.employmentStatus);
  if (!hasAbout && !skippedSet.has('about')) return 'about';

  const hasIncome = (fp.incomeSources || []).some((i) => Number(i.amount) > 0);
  if (!hasIncome && !skippedSet.has('income')) return 'income';

  const est = draft.expenseEstimates || {};
  const hasExpenses = Object.values(est).some((e) => e && (Number(e.amount) > 0 || e.na));
  if (!hasExpenses && !skippedSet.has('expenses')) return 'expenses';

  const hasSavingsOrDebt =
    Number(fp.savings?.currentSavings || 0) > 0 ||
    typeof draft.hasDebt === 'boolean' ||
    (fp.debts || []).length > 0;
  if (!hasSavingsOrDebt && !skippedSet.has('savings')) return 'savings';

  if (!(fp.goalsSelected || []).length && !skippedSet.has('goals')) return 'goals';
  if (!(fp.challenges || []).length && !skippedSet.has('challenges')) return 'challenges';

  return 'review';
}

function questionForTopic(topic, locale = 'en-IN', fp = null) {
  const isHi = locale === 'hi-IN';
  const name = fp?.personal?.name ? `, ${fp.personal.name.split(' ')[0]}` : '';
  switch (topic) {
    case 'about':
      return isHi
        ? `Namaste${name}! Main Nemo hoon. Aapki age kya hai aur aap kya kaam karte hain?`
        : `Hi${name}! I'm Nemo. What's your age group and what do you do for work?`;
    case 'income':
      return isHi
        ? 'Har mahine aapki net monthly income lagbhag kitni aati hai?'
        : 'How much do you roughly bring home each month after tax?';
    case 'expenses':
      return isHi
        ? 'Mahine ke main kharche kya hain — jaise rent, groceries ya bills?'
        : 'What are your main monthly expenses — like rent, groceries, or transport?';
    case 'savings':
      return isHi
        ? 'Abhi aapki total savings lagbhag kitni hai, aur kya koi loan EMI chal rahi hai?'
        : 'How much savings cushion do you have right now, and do you pay any loan EMIs?';
    case 'goals':
      return isHi
        ? 'Agle kuch mahino me aapka sabse bada money goal kya hai — savings badhana, kharch kam karna, ya koi bada plan?'
        : 'What matters most right now — building savings, cutting spending, or paying off debt?';
    case 'challenges':
      return isHi
        ? 'Paise manage karne me sabse zyada mushkil kahan aati hai?'
        : 'What feels hardest about managing your paycheck right now?';
    default:
      return isHi
        ? 'Sab details note ho gayi hain! Chaliye aapka plan review karte hain.'
        : 'Everything is captured! Let us open your review summary.';
  }
}

function buildPendingConfirmation(extracted) {
  if (extracted.primaryIncome?.amount > 0) {
    return {
      field: 'primaryIncome',
      amount: extracted.primaryIncome.amount,
      frequency: extracted.primaryIncome.frequency || 'monthly',
      label: `Income ${formatInrShort(extracted.primaryIncome.amount)}/mo`,
    };
  }
  if (extracted.expenseEstimates) {
    const entries = Object.entries(extracted.expenseEstimates);
    if (entries.length > 0) {
      const [categoryKey, amount] = entries[0];
      return {
        field: 'expense',
        categoryKey,
        amount,
        label: `${categoryKey} ${formatInrShort(amount)}/mo`,
      };
    }
  }
  if (extracted.currentSavings !== undefined) {
    return {
      field: 'currentSavings',
      amount: extracted.currentSavings,
      label: `Savings ${formatInrShort(extracted.currentSavings)}`,
    };
  }
  if (extracted.debts?.length > 0) {
    return {
      field: 'debt',
      amount: extracted.debts[0].monthlyPayment,
      label: `EMI ${formatInrShort(extracted.debts[0].monthlyPayment)}/mo`,
    };
  }
  return null;
}

async function persistExtractedFacts(userId, extracted, nextTopic) {
  if (!extracted || Object.keys(extracted).length === 0) return [];
  const chips = [];

  await withTransaction(async (client) => {
    const profRes = await client.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]);
    const prof = profRes.rows[0];
    if (!prof) return;

    const draft = { ...(prof.draft || {}) };
    const profileSets = [];
    const profileVals = [];

    if (extracted.name) {
      await client.query('UPDATE users SET full_name = $1, updated_at = now() WHERE id = $2', [
        extracted.name,
        userId,
      ]);
      chips.push({ key: 'name', label: extracted.name, chapter: 0 });
    }
    if (extracted.ageRange) {
      profileVals.push(extracted.ageRange);
      profileSets.push(`age_range = $${profileVals.length}`);
      chips.push({ key: 'ageRange', label: `Age ${extracted.ageRange}`, chapter: 0 });
    }
    if (extracted.employmentStatus) {
      profileVals.push(extracted.employmentStatus);
      profileSets.push(`employment_status = $${profileVals.length}`);
      chips.push({
        key: 'employmentStatus',
        label: extracted.employmentStatus.replace('_', ' '),
        chapter: 0,
      });
    }
    if (extracted.occupation) {
      profileVals.push(extracted.occupation);
      profileSets.push(`occupation = $${profileVals.length}`);
      chips.push({ key: 'occupation', label: extracted.occupation, chapter: 0 });
    }
    if (extracted.currentSavings !== undefined) {
      const sav = roundMoney(extracted.currentSavings);
      profileVals.push(sav);
      profileSets.push(`current_savings = $${profileVals.length}`);
      chips.push({
        key: 'currentSavings',
        label: `Savings ${formatInrShort(sav)}`,
        chapter: 3,
      });
    }
    if (extracted.goalsSelected?.length) {
      const mergedGoals = Array.from(
        new Set([...(prof.goals_selected || []), ...extracted.goalsSelected])
      );
      profileVals.push(mergedGoals);
      profileSets.push(`goals_selected = $${profileVals.length}`);
      chips.push({
        key: 'goalsSelected',
        label: `${mergedGoals.length} goal${mergedGoals.length > 1 ? 's' : ''}`,
        chapter: 4,
      });
    }
    if (extracted.challenges?.length) {
      const mergedChallenges = Array.from(
        new Set([...(prof.challenges || []), ...extracted.challenges])
      );
      profileVals.push(mergedChallenges);
      profileSets.push(`challenges = $${profileVals.length}`);
      chips.push({
        key: 'challenges',
        label: `${mergedChallenges.length} challenge${mergedChallenges.length > 1 ? 's' : ''}`,
        chapter: 5,
      });
    }

    if (extracted.expenseEstimates) {
      const nextEst = { ...(draft.expenseEstimates || {}) };
      for (const [k, v] of Object.entries(extracted.expenseEstimates)) {
        const amt = roundMoney(v);
        nextEst[k] = { amount: amt, na: false, source: 'onboarding_estimate' };
        chips.push({
          key: `exp_${k}`,
          label: `${k === 'housing' ? 'Rent' : k[0].toUpperCase() + k.slice(1)} ${formatInrShort(amt)}`,
          chapter: 2,
        });
      }
      draft.expenseEstimates = nextEst;

      // Sync housing rent into recurring_items so financial-profile computes committed bills cleanly
      if (extracted.expenseEstimates.housing > 0) {
        const rentAmt = roundMoney(extracted.expenseEstimates.housing);
        const catRes = await client.query(
          "SELECT id FROM categories WHERE slug = 'housing' AND user_id IS NULL LIMIT 1"
        );
        const catId = catRes.rows[0]?.id || null;
        const existingRent = await client.query(
          "SELECT id FROM recurring_items WHERE user_id = $1 AND kind = 'rent' LIMIT 1",
          [userId]
        );
        if (existingRent.rows[0]) {
          await client.query(
            "UPDATE recurring_items SET amount = $1, source = 'onboarding_estimate', updated_at = now() WHERE id = $2",
            [rentAmt, existingRent.rows[0].id]
          );
        } else {
          await client.query(
            `INSERT INTO recurring_items (user_id, category_id, name, kind, amount, frequency, source)
             VALUES ($1,$2,'Rent','rent',$3,'monthly','onboarding_estimate')`,
            [userId, catId, rentAmt]
          );
        }
      }
    }

    if (typeof extracted.hasDebt === 'boolean') {
      draft.hasDebt = extracted.hasDebt;
      if (!extracted.hasDebt) {
        chips.push({ key: 'hasDebt', label: 'No active loans', chapter: 3 });
      }
    }

    const stepNum = Math.max(0, TOPIC_ORDER.indexOf(nextTopic));
    profileVals.push(JSON.stringify(draft));
    profileSets.push(`draft = $${profileVals.length}::jsonb`);
    profileVals.push('voice');
    profileSets.push(`onboarding_mode = $${profileVals.length}`);
    profileVals.push('in_progress');
    profileSets.push(`onboarding_status = $${profileVals.length}`);
    if (stepNum >= 0) {
      profileVals.push(stepNum);
      profileSets.push(`onboarding_step = $${profileVals.length}`);
    }

    profileVals.push(userId);
    await client.query(
      `UPDATE profiles SET ${profileSets.join(', ')}, updated_at = now() WHERE user_id = $${profileVals.length}`,
      profileVals
    );

    if (extracted.primaryIncome?.amount > 0) {
      const incAmt = roundMoney(extracted.primaryIncome.amount);
      const freq = extracted.primaryIncome.frequency || 'monthly';
      const existingPrimary = await client.query(
        'SELECT id FROM income_sources WHERE user_id = $1 AND is_primary = true LIMIT 1',
        [userId]
      );
      if (existingPrimary.rows[0]) {
        await client.query(
          `UPDATE income_sources
           SET amount = $1, frequency = $2, type = $3, source = 'onboarding_estimate', updated_at = now()
           WHERE id = $4`,
          [incAmt, freq, extracted.primaryIncome.type || 'salary', existingPrimary.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO income_sources (user_id, name, type, amount, frequency, is_primary, source)
           VALUES ($1,$2,$3,$4,$5,true,'onboarding_estimate')`,
          [
            userId,
            extracted.primaryIncome.name || 'Primary Paycheck',
            extracted.primaryIncome.type || 'salary',
            incAmt,
            freq,
          ]
        );
      }
      chips.push({
        key: 'primaryIncome',
        label: `Income ${formatInrShort(incAmt)}/mo`,
        chapter: 1,
      });
    }

    if (extracted.debts?.length) {
      for (const d of extracted.debts) {
        const emi = roundMoney(d.monthlyPayment || 0);
        const bal = roundMoney(d.balance || 0);
        const existingDebt = await client.query(
          'SELECT id FROM debts WHERE user_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1',
          [userId, d.name]
        );
        if (existingDebt.rows[0]) {
          await client.query(
            'UPDATE debts SET monthly_payment = $1, balance = $2, updated_at = now() WHERE id = $3',
            [emi, bal, existingDebt.rows[0].id]
          );
        } else {
          await client.query(
            'INSERT INTO debts (user_id, name, balance, monthly_payment) VALUES ($1,$2,$3,$4)',
            [userId, d.name, bal, emi]
          );
        }
        chips.push({
          key: `debt_${d.name}`,
          label: `${d.name} ${formatInrShort(emi)}/mo`,
          chapter: 3,
        });
      }
    }
  });

  return chips;
}

async function callLlmVoiceTurn({ transcript, locale, session, fp, deterministicHints }) {
  const systemPrompt = `You are Nemo, a warm, concise AI finance companion guiding a user through financial onboarding in voice mode.
Return ONLY strict JSON matching:
{
  "assistantText": "Short, natural 1-2 sentence reply (under 35 words). Confirm numbers naturally, ask ONE next question, no generic hype.",
  "extracted": {
    "name"?: string,
    "ageRange"?: "18-24"|"25-34"|"35-44"|"45-54"|"55+",
    "employmentStatus"?: "salaried"|"self_employed"|"freelancer"|"student"|"business_owner"|"unemployed"|"retired"|"other",
    "occupation"?: string,
    "primaryIncome"?: { "amount": number, "frequency"?: "monthly"|"yearly"|"weekly"|"biweekly", "type"?: "salary"|"freelance"|"business"|"other" },
    "expenseEstimates"?: { "housing"?: number, "groceries"?: number, "transport"?: number, "utilities"?: number, "shopping"?: number, "entertainment"?: number, "subscriptions"?: number, "health"?: number, "other"?: number },
    "currentSavings"?: number,
    "hasDebt"?: boolean,
    "debts"?: [{ "name": string, "monthlyPayment": number, "balance": number }],
    "goalsSelected"?: string[],
    "challenges"?: string[]
  },
  "nextTopic": "about"|"income"|"expenses"|"savings"|"goals"|"challenges"|"review",
  "needsConfirmation": boolean,
  "done": boolean
}
Rules:
- Understand Indian numbers (60k=60000, 1.2 lakh=120000, 1.5 crore=15000000, ek lakh=100000, pachas hazaar=50000) and Hinglish/Hindi.
- Never invent values. Unknown answers are skipped.
- Handle corrections ("no make it 16k") cleanly against pending confirmation or last value.
- Match locale "${locale}": respond naturally in Hindi/Hinglish if hi-IN or hinglish, warm Indian English if en-IN.`;

  const contextSummary = {
    activeTopic: session.active_topic,
    pendingConfirmation: session.pending_confirmation,
    skippedTopics: session.skipped_topics || [],
    currentProfile: {
      personal: fp.personal,
      incomeSources: fp.incomeSources,
      debts: fp.debts,
      expenseEstimates: fp.draft?.expenseEstimates || {},
      goalsSelected: fp.goalsSelected,
      challenges: fp.challenges,
    },
    deterministicHints,
  };

  let messages = [
    ...(session.history || []).slice(-6),
    {
      role: 'user',
      content: `Context:\n${JSON.stringify(contextSummary)}\n\nUser said: "${transcript}"`,
    },
  ];

  // Prefer Groq (Qwen 3.8 27B) when GROQ_API_KEY is available for ultra-low latency
  if (isGroqConfigured()) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const rawJson = await callGroqChatJson({
          systemPrompt,
          messages,
          model: env.GROQ_MODEL_FAST || 'qwen/qwen3.8-27b',
          temperature: 0.2,
          maxTokens: 700,
        });
        return LlmVoiceTurnSchema.parse(rawJson);
      } catch (err) {
        const isFormatErr = err instanceof SyntaxError || err instanceof z.ZodError;
        if (!isFormatErr || attempt === 1) {
          if (!isAnthropicConfigured()) throw err;
          break;
        }
        messages = [
          ...messages,
          {
            role: 'user',
            content: 'Invalid JSON schema. Output ONLY valid JSON matching the exact schema.',
          },
        ];
      }
    }
  }

  if (!isAnthropicConfigured()) return null;

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const model = env.LLM_MODEL_FAST || 'claude-haiku-4-5-20251001';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const resp = await client.messages.create({
        model,
        max_tokens: 800,
        temperature: 0.2,
        system: systemPrompt,
        messages,
      });

      const rawText = resp.content?.find((b) => b.type === 'text')?.text || '';
      const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      const jsonText = fenced ? fenced[1] : rawText.slice(rawText.indexOf('{'), rawText.lastIndexOf('}') + 1);
      return LlmVoiceTurnSchema.parse(JSON.parse(jsonText));
    } catch (err) {
      const isFormatErr = err instanceof SyntaxError || err instanceof z.ZodError;
      if (!isFormatErr || attempt === 1) throw err;
      messages = [
        ...messages,
        {
          role: 'user',
          content: 'Invalid JSON schema. Output ONLY valid JSON matching the exact schema.',
        },
      ];
    }
  }
  return null;
}

function buildDeterministicTurnResponse({ transcript, locale, session, fp }) {
  const { intent, extracted } = extractOnboardingFactsDeterministic({
    transcript,
    activeTopic: session.active_topic,
    pendingConfirmation: session.pending_confirmation,
  });

  const skippedSet = new Set(session.skipped_topics || []);
  const activeTopic = session.active_topic || 'about';

  if (intent === 'skip') {
    skippedSet.add(activeTopic);
    const nextTopic = nextMissingTopic(fp, skippedSet);
    const done = nextTopic === 'review';
    return {
      assistantText: done
        ? questionForTopic('review', locale, fp)
        : `No worries, we can skip that. ${questionForTopic(nextTopic, locale, fp)}`,
      extracted: {},
      nextTopic,
      needsConfirmation: false,
      done,
      skippedTopics: Array.from(skippedSet),
    };
  }

  // User confirmed a previously asked number
  if (intent === 'confirm' && session.pending_confirmation) {
    const nextTopic = nextMissingTopic(fp, skippedSet);
    const done = nextTopic === 'review';
    return {
      assistantText: done
        ? `Locked in! ${questionForTopic('review', locale, fp)}`
        : `Got it, saved! ${questionForTopic(nextTopic, locale, fp)}`,
      extracted: {},
      nextTopic,
      needsConfirmation: false,
      done,
      skippedTopics: Array.from(skippedSet),
    };
  }

  const hasNewFacts = Object.keys(extracted).length > 0;
  if (!hasNewFacts) {
    const isHi = locale === 'hi-IN';
    return {
      assistantText: isHi
        ? `Mujhe thoda clear nahi samajh aaya — ${questionForTopic(activeTopic, locale, fp)}`
        : `I didn't quite catch a clear detail there — ${questionForTopic(activeTopic, locale, fp)}`,
      extracted: {},
      nextTopic: activeTopic,
      needsConfirmation: false,
      done: false,
      couldNotUnderstand: true,
      skippedTopics: Array.from(skippedSet),
    };
  }

  // Build confirmation question for newly captured monetary numbers
  const pendingConf = buildPendingConfirmation(extracted);
  // Predict next topic if all required fields in current topic were filled
  const projectedFp = {
    ...fp,
    personal: {
      ...fp.personal,
      ageRange: extracted.ageRange || fp.personal?.ageRange,
      employmentStatus: extracted.employmentStatus || fp.personal?.employmentStatus,
    },
    incomeSources: extracted.primaryIncome
      ? [{ amount: extracted.primaryIncome.amount }]
      : fp.incomeSources,
    draft: {
      ...fp.draft,
      expenseEstimates: {
        ...(fp.draft?.expenseEstimates || {}),
        ...(extracted.expenseEstimates || {}),
      },
      hasDebt:
        typeof extracted.hasDebt === 'boolean' ? extracted.hasDebt : fp.draft?.hasDebt,
    },
    savings: {
      currentSavings:
        extracted.currentSavings !== undefined
          ? extracted.currentSavings
          : fp.savings?.currentSavings,
    },
    debts: extracted.debts?.length ? extracted.debts : fp.debts,
    goalsSelected: extracted.goalsSelected?.length ? extracted.goalsSelected : fp.goalsSelected,
    challenges: extracted.challenges?.length ? extracted.challenges : fp.challenges,
  };

  const nextTopic = nextMissingTopic(projectedFp, skippedSet);
  const done = nextTopic === 'review' && !pendingConf;

  let assistantText = '';
  if (pendingConf) {
    const nextQ =
      nextTopic === 'review'
        ? 'If that looks right, say yes to wrap up!'
        : questionForTopic(nextTopic, locale, projectedFp);
    assistantText =
      intent === 'correction'
        ? `Updated to ${pendingConf.label}, right? ${nextQ}`
        : `Got it — ${pendingConf.label}, right? ${nextQ}`;
  } else {
    assistantText = done
      ? questionForTopic('review', locale, projectedFp)
      : `Noted! ${questionForTopic(nextTopic, locale, projectedFp)}`;
  }

  return {
    assistantText,
    extracted,
    nextTopic,
    needsConfirmation: Boolean(pendingConf),
    done,
    pendingConfirmation: pendingConf,
    skippedTopics: Array.from(skippedSet),
  };
}

/**
 * Handle one conversational voice onboarding turn.
 */
export async function processVoiceOnboardingTurn(
  userId,
  { sessionId, transcript = '', locale = 'en-IN', init = false, reset = false }
) {
  if (!sessionId) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'sessionId is required',
    });
  }

  if (reset) {
    await query('DELETE FROM voice_onboarding_sessions WHERE user_id = $1 AND session_key = $2', [
      userId,
      sessionId,
    ]);
  }

  let sessRes = await query(
    'SELECT * FROM voice_onboarding_sessions WHERE user_id = $1 AND session_key = $2 LIMIT 1',
    [userId, sessionId]
  );

  const fp = await getFinancialProfile(userId);

  if (!sessRes.rows[0]) {
    const firstTopic = nextMissingTopic(fp, new Set());
    const ins = await query(
      `INSERT INTO voice_onboarding_sessions (user_id, session_key, locale, active_topic)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [userId, sessionId, locale, firstTopic === 'review' ? 'about' : firstTopic]
    );
    sessRes = ins;
  }

  const session = sessRes.rows[0];

  // Opening greeting turn when user launches Talk to Nemo
  if (init || !String(transcript || '').trim()) {
    const topic = nextMissingTopic(fp, new Set(session.skipped_topics || []));
    const active = topic === 'review' ? 'about' : topic;
    const greeting = questionForTopic(active, locale, fp);
    return {
      sessionId,
      assistantText: greeting,
      extracted: {},
      capturedChips: [],
      nextTopic: active,
      needsConfirmation: false,
      done: false,
      couldNotUnderstand: false,
      financialProfile: fp,
    };
  }

  const detResult = buildDeterministicTurnResponse({
    transcript,
    locale,
    session,
    fp,
  });

  let finalTurn = detResult;

  if (isLlmConfigured()) {
    try {
      const llmTurn = await callLlmVoiceTurn({
        transcript,
        locale,
        session,
        fp,
        deterministicHints: detResult.extracted,
      });
      if (llmTurn) {
        finalTurn = {
          ...llmTurn,
          // Merge deterministic amount precision if LLM returned empty on clear numbers
          extracted:
            Object.keys(llmTurn.extracted || {}).length > 0
              ? llmTurn.extracted
              : detResult.extracted,
          pendingConfirmation: llmTurn.needsConfirmation
            ? buildPendingConfirmation(
                Object.keys(llmTurn.extracted || {}).length > 0
                  ? llmTurn.extracted
                  : detResult.extracted
              )
            : null,
          skippedTopics: detResult.skippedTopics,
        };
      }
    } catch {
      // Fallback gracefully to deterministic NLU turn
    }
  }

  const capturedChips = await persistExtractedFacts(
    userId,
    finalTurn.extracted,
    finalTurn.nextTopic === 'review' ? 'challenges' : finalTurn.nextTopic
  );

  const nextHistory = [
    ...(session.history || []).slice(-10),
    { role: 'user', content: transcript },
    { role: 'assistant', content: finalTurn.assistantText },
  ];

  await query(
    `UPDATE voice_onboarding_sessions
     SET locale = $3,
         active_topic = $4,
         pending_confirmation = $5::jsonb,
         skipped_topics = $6,
         history = $7::jsonb,
         turn_count = turn_count + 1,
         updated_at = now()
     WHERE user_id = $1 AND session_key = $2`,
    [
      userId,
      sessionId,
      locale,
      finalTurn.nextTopic === 'review' ? 'challenges' : finalTurn.nextTopic,
      finalTurn.pendingConfirmation ? JSON.stringify(finalTurn.pendingConfirmation) : null,
      finalTurn.skippedTopics || session.skipped_topics || [],
      JSON.stringify(nextHistory),
    ]
  );

  const refreshedProfile = await getFinancialProfile(userId);

  return {
    sessionId,
    assistantText: finalTurn.assistantText,
    extracted: finalTurn.extracted,
    capturedChips,
    nextTopic: finalTurn.nextTopic,
    needsConfirmation: Boolean(finalTurn.needsConfirmation),
    done: Boolean(finalTurn.done),
    couldNotUnderstand: Boolean(finalTurn.couldNotUnderstand),
    financialProfile: refreshedProfile,
  };
}
