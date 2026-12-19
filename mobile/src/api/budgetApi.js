import { apiClient } from './client';

export const budgetApi = {
  async getMonth(month) {
    const res = await apiClient.get('/budgets', { params: month ? { month } : undefined });
    return res.data;
  },

  async upsertMonth(month, payload) {
    const res = await apiClient.put(`/budgets/${month}`, payload);
    return res.data;
  },

  async suggest(month) {
    const res = await apiClient.get('/budgets/suggest', { params: month ? { month } : undefined });
    return res.data;
  },
};
