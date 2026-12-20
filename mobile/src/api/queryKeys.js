/**
 * Centralized TanStack Query key factory for cache invalidation consistency.
 */
export const queryKeys = {
  health: ['server-health'],
  auth: {
    me: ['auth', 'me'],
  },
  profile: {
    detail: ['profile', 'detail'],
    financial: ['profile', 'financial'],
  },
  incomeSources: {
    all: ['income-sources'],
    list: (params) => ['income-sources', 'list', params || {}],
  },
  recurringItems: {
    all: ['recurring-items'],
    list: (params) => ['recurring-items', 'list', params || {}],
  },
  debts: {
    all: ['debts'],
    list: (params) => ['debts', 'list', params || {}],
  },
  goals: {
    all: ['goals'],
    list: (params) => ['goals', 'list', params || {}],
  },
  statements: {
    all: ['statements'],
    detail: (id) => ['statements', 'detail', id],
    categories: ['statements', 'categories'],
  },
  dashboard: {
    all: ['dashboard'],
    month: (month) => ['dashboard', month || 'current'],
  },
  transactions: {
    all: ['transactions'],
    list: (filters) => ['transactions', 'list', filters || {}],
    summary: (params) => ['transactions', 'summary', params || {}],
  },
  budgets: {
    all: ['budgets'],
    month: (month) => ['budgets', 'month', month || 'current'],
    suggest: (month) => ['budgets', 'suggest', month || 'current'],
  },
  insights: {
    all: ['insights'],
    weeklyRecap: ['insights', 'weekly-recap'],
  },
  notifications: {
    all: ['notifications'],
    list: ['notifications', 'list'],
    preferences: ['notifications', 'preferences'],
  },
  chat: {
    all: ['chat'],
    conversations: (search) => ['chat', 'conversations', search || ''],
    messages: (conversationId) => ['chat', 'messages', conversationId || 'new'],
    memories: ['chat', 'memories'],
  },
};
