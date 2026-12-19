import { create } from 'zustand';
import { onboardingApi, profileApi } from '@/api';

const FREQ_MULTIPLIER = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
  irregular: 1,
};

export function toMonthlyEquivalent(amount, frequency = 'monthly') {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * (FREQ_MULTIPLIER[frequency] ?? 1));
}

let draftSyncTimer = null;
let pendingDraftPatch = {};

const INITIAL_STATE = {
  hydrated: false,
  saving: false,
  currentChapter: 0, // 0..6 or 'review'
  transitionDir: 'forward',
  returnToReview: false,

  // Chapter 1: About
  name: '',
  ageRange: null,
  employmentStatus: null,
  occupation: '',

  // Chapter 2: Income
  incomeMode: 'monthly',
  primaryIncome: {
    id: null,
    name: 'Primary Paycheck',
    type: 'salary',
    amount: 0,
    frequency: 'monthly',
    nextPayDate: null,
  },
  extraIncomes: [],

  // Chapter 3: Monthly Expenses
  expenseEstimates: {},
  subscriptions: [], // { id, serviceKey, name, amount, frequency }

  // Chapter 4: Savings & Commitments
  currentSavings: 0,
  hasDebt: null,
  debts: [],
  commitments: [],

  // Chapter 5: Goals
  goalsSelected: [],
  majorPurchase: {
    goalId: null,
    name: '',
    targetAmount: 0,
    targetDate: null,
  },

  // Chapter 6: Challenges
  challenges: [],

  // Chapter 7: Statement
  statementStatus: 'pending', // 'pending' | 'skipped' | 'uploaded'
};

/**
 * Shared onboarding draft store used by manual (Step 5) and voice (Step 7) onboarding.
 */
export const useOnboardingStore = create((set, get) => ({
  ...INITIAL_STATE,

  resetStore: () => {
    clearTimeout(draftSyncTimer);
    pendingDraftPatch = {};
    set({ ...INITIAL_STATE });
  },

  hydrateFromServer: async (fallbackName = '') => {
    try {
      const [fp, profileRes] = await Promise.all([
        profileApi.getFinancialProfile(),
        profileApi.getProfile(),
      ]);

      const personal = fp?.personal || {};
      const serverProfile = profileRes?.profile || {};
      const draft = fp?.draft || serverProfile.draft || {};

      const incomeSources = fp?.incomeSources || [];
      const primaryRow = incomeSources.find((i) => i.isPrimary) || incomeSources[0] || null;
      const extraRows = incomeSources.filter((i) => !primaryRow || i.id !== primaryRow.id);

      const recurringItems = fp?.recurringItems || [];
      const subscriptionRows = recurringItems
        .filter((r) => r.kind === 'subscription')
        .map((r) => ({
          id: r.id,
          serviceKey: r.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          name: r.name,
          amount: Number(r.amount || 0),
          frequency: r.frequency || 'monthly',
        }));

      const commitmentRows = recurringItems
        .filter((r) => r.kind !== 'subscription')
        .map((r) => ({
          id: r.id,
          kind: r.kind || 'other',
          name: r.name,
          amount: Number(r.amount || 0),
          frequency: r.frequency || 'monthly',
        }));

      const debts = (fp?.debts || []).map((d) => ({
        id: d.id,
        name: d.name,
        balance: Number(d.balance || 0),
        monthlyPayment: Number(d.monthlyPayment || 0),
        interestRate: d.interestRate ?? null,
      }));

      const goals = fp?.goals || [];
      const draftMajor = draft.majorPurchase || {};
      const matchedGoal =
        goals.find((g) => g.id === draftMajor.goalId) || goals[0] || null;

      const rawStep = Number(serverProfile.onboardingStep ?? 0);
      const restoredChapter =
        draft.inReview || rawStep >= 7
          ? 'review'
          : Math.max(0, Math.min(6, Number.isFinite(rawStep) ? rawStep : 0));

      set({
        hydrated: true,
        currentChapter: restoredChapter,
        returnToReview: false,
        name: personal.name || fallbackName || '',
        ageRange: personal.ageRange || null,
        employmentStatus: personal.employmentStatus || null,
        occupation: personal.occupation || '',
        incomeMode: draft.incomeMode || 'monthly',
        primaryIncome: primaryRow
          ? {
              id: primaryRow.id,
              name: primaryRow.name,
              type: primaryRow.type || 'salary',
              amount: Number(primaryRow.amount || 0),
              frequency: primaryRow.frequency || 'monthly',
              nextPayDate: primaryRow.nextPayDate
                ? String(primaryRow.nextPayDate).slice(0, 10)
                : null,
            }
          : {
              ...INITIAL_STATE.primaryIncome,
              ...(draft.primaryIncome || {}),
            },
        extraIncomes: extraRows.map((i) => ({
          id: i.id,
          name: i.name,
          type: i.type || 'other',
          amount: Number(i.amount || 0),
          frequency: i.frequency || 'monthly',
        })),
        expenseEstimates: draft.expenseEstimates || {},
        subscriptions: subscriptionRows,
        currentSavings: Number(fp?.savings?.currentSavings ?? serverProfile.currentSavings ?? 0),
        hasDebt:
          debts.length > 0
            ? true
            : typeof draft.hasDebt === 'boolean'
              ? draft.hasDebt
              : null,
        debts,
        commitments: commitmentRows,
        goalsSelected: fp?.goalsSelected || serverProfile.goalsSelected || [],
        majorPurchase: matchedGoal
          ? {
              goalId: matchedGoal.id,
              name: matchedGoal.name,
              targetAmount: Number(matchedGoal.targetAmount || 0),
              targetDate: matchedGoal.targetDate
                ? String(matchedGoal.targetDate).slice(0, 10)
                : null,
            }
          : {
              goalId: draftMajor.goalId || null,
              name: draftMajor.name || '',
              targetAmount: Number(draftMajor.targetAmount || 0),
              targetDate: draftMajor.targetDate || null,
            },
        challenges: fp?.challenges || serverProfile.challenges || [],
        statementStatus: draft.statementStatus || 'pending',
      });
    } catch {
      set((s) => ({
        hydrated: true,
        name: s.name || fallbackName || '',
      }));
    }
  },

  scheduleDraftSync: (draftPatch = {}, explicitStep) => {
    pendingDraftPatch = { ...pendingDraftPatch, ...draftPatch };
    clearTimeout(draftSyncTimer);

    draftSyncTimer = setTimeout(async () => {
      const patch = pendingDraftPatch;
      pendingDraftPatch = {};
      const st = get();
      const stepNum =
        typeof explicitStep === 'number'
          ? explicitStep
          : st.currentChapter === 'review'
            ? 7
            : st.currentChapter;

      set({ saving: true });
      try {
        await onboardingApi.updateProgress({
          step: stepNum,
          mode: 'manual',
          status: 'in_progress',
          draft: patch,
        });
      } catch {
        // Non-blocking background sync; next step retry preserves state
      } finally {
        set({ saving: false });
      }
    }, 380);
  },

  goToChapter: (target, options = {}) => {
    const cur = get().currentChapter;
    const curIdx = cur === 'review' ? 7 : Number(cur || 0);
    const nextIdx = target === 'review' ? 7 : Number(target || 0);
    const direction = nextIdx >= curIdx ? 'forward' : 'backward';
    const inReview = target === 'review';

    set({
      currentChapter: target,
      transitionDir: direction,
      returnToReview: Boolean(options.returnToReview),
    });

    get().scheduleDraftSync({ inReview }, nextIdx);
  },

  setAboutFields: (patch) => {
    set((s) => ({ ...s, ...patch }));
  },

  setIncomeMode: (incomeMode) => {
    set({ incomeMode });
    get().scheduleDraftSync({ incomeMode });
  },

  setPrimaryIncomeLocal: (patch) => {
    set((s) => ({
      primaryIncome: { ...s.primaryIncome, ...patch },
    }));
  },

  syncPrimaryIncomeToServer: async () => {
    const { primaryIncome } = get();
    const amount = Number(primaryIncome.amount || 0);
    if (amount <= 0) return null;

    set({ saving: true });
    try {
      const payload = {
        name: primaryIncome.name || 'Primary Paycheck',
        type: primaryIncome.type || 'salary',
        amount,
        frequency: primaryIncome.frequency || 'monthly',
        isPrimary: true,
        nextPayDate: primaryIncome.nextPayDate || null,
        source: 'onboarding_estimate',
      };

      const saved = primaryIncome.id
        ? await profileApi.updateIncomeSource(primaryIncome.id, payload)
        : await profileApi.createIncomeSource(payload);

      set((s) => ({
        primaryIncome: {
          ...s.primaryIncome,
          id: saved.id,
        },
      }));
      return saved;
    } finally {
      set({ saving: false });
    }
  },

  addExtraIncome: async ({ name, type = 'other', amount, frequency = 'monthly' }) => {
    set({ saving: true });
    try {
      const saved = await profileApi.createIncomeSource({
        name: name.trim(),
        type,
        amount: Number(amount),
        frequency,
        isPrimary: false,
        source: 'onboarding_estimate',
      });
      set((s) => ({
        extraIncomes: [
          ...s.extraIncomes,
          {
            id: saved.id,
            name: saved.name,
            type: saved.type,
            amount: Number(saved.amount),
            frequency: saved.frequency,
          },
        ],
      }));
      return saved;
    } finally {
      set({ saving: false });
    }
  },

  removeExtraIncome: async (id) => {
    set((s) => ({
      extraIncomes: s.extraIncomes.filter((item) => item.id !== id),
    }));
    await profileApi.deleteIncomeSource(id).catch(() => {});
  },

  setExpenseCategory: (key, entry) => {
    set((s) => {
      const next = {
        ...s.expenseEstimates,
        [key]: {
          amount: Number(entry?.amount || 0),
          na: Boolean(entry?.na),
        },
      };
      get().scheduleDraftSync({ expenseEstimates: next });
      return { expenseEstimates: next };
    });
  },

  upsertSubscriptionItem: async ({ serviceKey, name, amount }) => {
    const existing = get().subscriptions.find((s) => s.serviceKey === serviceKey);
    const numAmount = Math.max(0, Number(amount || 0));

    set({ saving: true });
    try {
      const saved = existing?.id
        ? await profileApi.updateRecurringItem(existing.id, {
            name,
            amount: numAmount,
            frequency: 'monthly',
            kind: 'subscription',
            source: 'onboarding_estimate',
          })
        : await profileApi.createRecurringItem({
            name,
            amount: numAmount,
            frequency: 'monthly',
            kind: 'subscription',
            source: 'onboarding_estimate',
          });

      set((s) => {
        const filtered = s.subscriptions.filter((item) => item.serviceKey !== serviceKey);
        const nextSubs = [
          ...filtered,
          {
            id: saved.id,
            serviceKey,
            name: saved.name,
            amount: Number(saved.amount),
            frequency: saved.frequency,
          },
        ];
        const subTotal = nextSubs.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const nextEstimates = {
          ...s.expenseEstimates,
          subscriptions: { amount: subTotal, na: false },
        };
        get().scheduleDraftSync({ expenseEstimates: nextEstimates });
        return {
          subscriptions: nextSubs,
          expenseEstimates: nextEstimates,
        };
      });
    } finally {
      set({ saving: false });
    }
  },

  removeSubscriptionItem: async (serviceKey) => {
    const existing = get().subscriptions.find((s) => s.serviceKey === serviceKey);
    set((s) => {
      const nextSubs = s.subscriptions.filter((item) => item.serviceKey !== serviceKey);
      const subTotal = nextSubs.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const nextEstimates = {
        ...s.expenseEstimates,
        subscriptions: { amount: subTotal, na: subTotal === 0 && Boolean(s.expenseEstimates.subscriptions?.na) },
      };
      get().scheduleDraftSync({ expenseEstimates: nextEstimates });
      return {
        subscriptions: nextSubs,
        expenseEstimates: nextEstimates,
      };
    });
    if (existing?.id) {
      await profileApi.deleteRecurringItem(existing.id).catch(() => {});
    }
  },

  setSavingsAndDebtFlag: (patch) => {
    set((s) => ({ ...s, ...patch }));
    if (patch.hasDebt !== undefined) {
      get().scheduleDraftSync({ hasDebt: patch.hasDebt });
    }
  },

  addDebtItem: async ({ name, balance, monthlyPayment, interestRate }) => {
    set({ saving: true });
    try {
      const saved = await profileApi.createDebt({
        name: name.trim(),
        balance: Number(balance),
        monthlyPayment: Number(monthlyPayment || 0),
        interestRate:
          interestRate !== '' && interestRate !== null && interestRate !== undefined
            ? Number(interestRate)
            : null,
      });
      set((s) => ({
        hasDebt: true,
        debts: [
          ...s.debts,
          {
            id: saved.id,
            name: saved.name,
            balance: Number(saved.balance),
            monthlyPayment: Number(saved.monthlyPayment),
            interestRate: saved.interestRate,
          },
        ],
      }));
      get().scheduleDraftSync({ hasDebt: true });
      return saved;
    } finally {
      set({ saving: false });
    }
  },

  removeDebtItem: async (id) => {
    set((s) => ({
      debts: s.debts.filter((d) => d.id !== id),
    }));
    await profileApi.deleteDebt(id).catch(() => {});
  },

  addCommitmentItem: async ({ name, kind = 'other', amount, frequency = 'monthly' }) => {
    set({ saving: true });
    try {
      const saved = await profileApi.createRecurringItem({
        name: name.trim(),
        kind,
        amount: Number(amount),
        frequency,
        source: 'onboarding_estimate',
      });
      set((s) => ({
        commitments: [
          ...s.commitments,
          {
            id: saved.id,
            kind: saved.kind,
            name: saved.name,
            amount: Number(saved.amount),
            frequency: saved.frequency,
          },
        ],
      }));
      return saved;
    } finally {
      set({ saving: false });
    }
  },

  removeCommitmentItem: async (id) => {
    set((s) => ({
      commitments: s.commitments.filter((c) => c.id !== id),
    }));
    await profileApi.deleteRecurringItem(id).catch(() => {});
  },

  setGoalsState: (patch) => {
    set((s) => ({ ...s, ...patch }));
  },

  syncMajorPurchaseGoal: async () => {
    const { goalsSelected, majorPurchase } = get();
    if (!goalsSelected.includes('major_purchase')) return null;
    if (!majorPurchase.name?.trim() || Number(majorPurchase.targetAmount) <= 0) return null;

    set({ saving: true });
    try {
      const payload = {
        name: majorPurchase.name.trim(),
        icon: 'sparkles',
        color: '#3FA66B',
        targetAmount: Number(majorPurchase.targetAmount),
        targetDate: majorPurchase.targetDate || null,
      };

      const saved = majorPurchase.goalId
        ? await profileApi.updateGoal(majorPurchase.goalId, payload)
        : await profileApi.createGoal(payload);

      const nextMajor = {
        goalId: saved.id,
        name: saved.name,
        targetAmount: Number(saved.targetAmount),
        targetDate: saved.targetDate ? String(saved.targetDate).slice(0, 10) : null,
      };
      set({ majorPurchase: nextMajor });
      get().scheduleDraftSync({ majorPurchase: nextMajor });
      return saved;
    } finally {
      set({ saving: false });
    }
  },

  setChallenges: (challenges) => {
    set({ challenges });
  },

  setStatementStatus: (statementStatus) => {
    set({ statementStatus });
    get().scheduleDraftSync({ statementStatus });
  },
}));

/**
 * Pure selector computing monthly snapshot numbers from onboarding store state.
 */
export function computeOnboardingTotals(state) {
  const primaryMonthly = toMonthlyEquivalent(
    state.primaryIncome?.amount,
    state.primaryIncome?.frequency || 'monthly'
  );
  const extraMonthly = (state.extraIncomes || []).reduce(
    (sum, item) => sum + toMonthlyEquivalent(item.amount, item.frequency),
    0
  );
  const monthlyIncome = primaryMonthly + extraMonthly;

  const categoryExpenses = Object.values(state.expenseEstimates || {}).reduce(
    (sum, entry) => sum + (entry && !entry.na ? Number(entry.amount || 0) : 0),
    0
  );
  const commitmentsMonthly = (state.commitments || []).reduce(
    (sum, item) => sum + toMonthlyEquivalent(item.amount, item.frequency),
    0
  );
  const estimatedExpenses = Math.round(categoryExpenses + commitmentsMonthly);

  const monthlyDebtPayments = Math.round(
    (state.debts || []).reduce((sum, item) => sum + Number(item.monthlyPayment || 0), 0)
  );

  const leftover = monthlyIncome - estimatedExpenses - monthlyDebtPayments;

  return {
    monthlyIncome,
    estimatedExpenses,
    monthlyDebtPayments,
    leftover,
  };
}
