import { apiClient } from './client';

export const transactionApi = {
  async list(params = {}) {
    const res = await apiClient.get('/transactions', { params });
    return res.data;
  },

  async summary(params = {}) {
    const res = await apiClient.get('/transactions/summary', { params });
    return res.data;
  },

  async create(payload) {
    const res = await apiClient.post('/transactions', payload);
    return res.data;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/transactions/${id}`, payload);
    return res.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/transactions/${id}`);
    return res.data;
  },
};
