import { apiClient } from './client';

export const authApi = {
  async signup({ name, email, password, deviceInfo }) {
    const res = await apiClient.post('/auth/signup', { name, email, password, deviceInfo });
    return res.data;
  },

  async login({ email, password, deviceInfo }) {
    const res = await apiClient.post('/auth/login', { email, password, deviceInfo });
    return res.data;
  },

  async refresh({ refreshToken, deviceInfo }) {
    const res = await apiClient.post('/auth/refresh', { refreshToken, deviceInfo });
    return res.data;
  },

  async logout({ refreshToken }) {
    const res = await apiClient.post('/auth/logout', { refreshToken });
    return res.data;
  },

  async forgotPassword({ email }) {
    const res = await apiClient.post('/auth/forgot-password', { email });
    return res.data;
  },

  async getMe() {
    const res = await apiClient.get('/auth/me');
    return res.data;
  },

  async changePassword({ currentPassword, newPassword }) {
    const res = await apiClient.post('/auth/change-password', { currentPassword, newPassword });
    return res.data;
  },

  async changeEmail({ newEmail, password }) {
    const res = await apiClient.patch('/auth/email', { newEmail, password });
    return res.data;
  },

  async exportData() {
    const res = await apiClient.get('/auth/export');
    return res.data;
  },

  async deleteAccount({ password, confirmation }) {
    const res = await apiClient.delete('/auth/account', {
      data: { password, confirmation },
    });
    return res.data;
  },

  async getGoogleConfig() {
    const res = await apiClient.get('/auth/google/config');
    return res.data;
  },

  async googleLogin({ supabaseAccessToken, idToken, deviceInfo }) {
    const res = await apiClient.post('/auth/google', {
      supabaseAccessToken,
      idToken,
      deviceInfo,
    });
    return res.data;
  },
};
