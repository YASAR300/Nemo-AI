import { apiClient } from './client';

export const goalApi = {
  async list(params = { page: 1, limit: 50 }) {
    const res = await apiClient.get('/goals', { params });
    return res.data;
  },

  async getDetails(id) {
    const res = await apiClient.get(`/goals/${id}`);
    return res.data;
  },

  async create(payload) {
    const res = await apiClient.post('/goals', payload);
    return res.data.item;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/goals/${id}`, payload);
    return res.data.item;
  },

  async remove(id) {
    const res = await apiClient.delete(`/goals/${id}`);
    return res.data;
  },

  async addContribution(id, payload) {
    const res = await apiClient.post(`/goals/${id}/contributions`, payload);
    return res.data;
  },
};
