import { apiClient, unwrapResponse } from './client';

export const notificationApi = {
  async list(limit = 50) {
    return unwrapResponse(apiClient.get('/notifications', { params: { limit } }));
  },

  async markRead(id) {
    return unwrapResponse(apiClient.patch(`/notifications/${id}/read`));
  },

  async markAllRead() {
    return unwrapResponse(apiClient.post('/notifications/read-all'));
  },

  async remove(id) {
    return unwrapResponse(apiClient.delete(`/notifications/${id}`));
  },

  async getPreferences() {
    const data = await unwrapResponse(apiClient.get('/notifications/preferences'));
    return data.preferences;
  },

  async updatePreferences(payload) {
    const data = await unwrapResponse(apiClient.patch('/notifications/preferences', payload));
    return data.preferences;
  },

  async registerToken({ expoPushToken, platform, deviceName }) {
    return unwrapResponse(
      apiClient.post('/notifications/token', { expoPushToken, platform, deviceName })
    );
  },

  async unregisterToken(expoPushToken) {
    return unwrapResponse(
      apiClient.delete('/notifications/token', {
        data: expoPushToken ? { expoPushToken } : {},
      })
    );
  },

  async sendTest() {
    return unwrapResponse(apiClient.post('/notifications/test'));
  },

  async getWeeklyRecap() {
    const data = await unwrapResponse(apiClient.get('/insights/weekly-recap'));
    return data.recap;
  },
};
