import { apiClient } from './client';

export const onboardingApi = {
  async updateProgress(payload) {
    const res = await apiClient.patch('/onboarding/progress', payload);
    return res.data;
  },

  async complete(payload = {}) {
    const res = await apiClient.post('/onboarding/complete', payload);
    return res.data;
  },
};
