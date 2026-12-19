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

  async voiceTurn(payload) {
    const res = await apiClient.post('/onboarding/voice/turn', payload, {
      timeout: 30000,
    });
    return res.data;
  },

  async synthesizeVoice(payload) {
    const res = await apiClient.post('/onboarding/voice/tts', payload, {
      timeout: 24000,
    });
    return res.data;
  },
};
