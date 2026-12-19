import { apiClient } from './client';

export const profileApi = {
  async getProfile() {
    const res = await apiClient.get('/profile');
    return res.data;
  },

  async updateProfile(payload) {
    const res = await apiClient.patch('/profile', payload);
    return res.data;
  },

  async getFinancialProfile() {
    const res = await apiClient.get('/financial-profile');
    return res.data;
  },

  async listIncomeSources(params) {
    const res = await apiClient.get('/income-sources', { params });
    return res.data;
  },

  async createIncomeSource(payload) {
    const res = await apiClient.post('/income-sources', payload);
    return res.data.item;
  },

  async updateIncomeSource(id, payload) {
    const res = await apiClient.patch(`/income-sources/${id}`, payload);
    return res.data.item;
  },

  async deleteIncomeSource(id) {
    const res = await apiClient.delete(`/income-sources/${id}`);
    return res.data;
  },

  async markIncomeReceived(id, payload = {}) {
    const res = await apiClient.post(`/income-sources/${id}/mark-received`, payload);
    return res.data;
  },

  async listRecurringItems(params) {
    const res = await apiClient.get('/recurring-items', { params });
    return res.data;
  },

  async createRecurringItem(payload) {
    const res = await apiClient.post('/recurring-items', payload);
    return res.data.item;
  },

  async updateRecurringItem(id, payload) {
    const res = await apiClient.patch(`/recurring-items/${id}`, payload);
    return res.data.item;
  },

  async deleteRecurringItem(id) {
    const res = await apiClient.delete(`/recurring-items/${id}`);
    return res.data;
  },

  async listDebts(params) {
    const res = await apiClient.get('/debts', { params });
    return res.data;
  },

  async createDebt(payload) {
    const res = await apiClient.post('/debts', payload);
    return res.data.item;
  },

  async updateDebt(id, payload) {
    const res = await apiClient.patch(`/debts/${id}`, payload);
    return res.data.item;
  },

  async deleteDebt(id) {
    const res = await apiClient.delete(`/debts/${id}`);
    return res.data;
  },

  async listGoals(params) {
    const res = await apiClient.get('/goals', { params });
    return res.data;
  },

  async createGoal(payload) {
    const res = await apiClient.post('/goals', payload);
    return res.data.item;
  },

  async updateGoal(id, payload) {
    const res = await apiClient.patch(`/goals/${id}`, payload);
    return res.data.item;
  },

  async deleteGoal(id) {
    const res = await apiClient.delete(`/goals/${id}`);
    return res.data;
  },
};
