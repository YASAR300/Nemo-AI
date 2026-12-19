import { apiClient } from './client';

export const dashboardApi = {
  /**
   * Fetch all aggregated dashboard metrics, budgets, goals, 6-month trend,
   * recent transactions and insights for a given month (YYYY-MM).
   * @param {string} [month]
   */
  getDashboard: async (month) => {
    const params = month ? { month } : undefined;
    const res = await apiClient.get('/dashboard', { params });
    return res.data;
  },
};
