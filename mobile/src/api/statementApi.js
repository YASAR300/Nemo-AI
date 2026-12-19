import { apiClient } from './client';

export const statementApi = {
  /**
   * Upload a PDF bank statement using multipart/form-data with determinate progress updates.
   * @param {{ fileUri: string, fileName: string, mimeType?: string, password?: string, onUploadProgress?: (pct: number) => void }} params
   */
  uploadStatement: async ({ fileUri, fileName, mimeType, password, onUploadProgress }) => {
    const formData = new FormData();
    formData.append('file', {
      uri: fileUri,
      name: fileName || 'statement.pdf',
      type: mimeType || 'application/pdf',
    });
    if (password) {
      formData.append('password', password);
    }

    const res = await apiClient.post('/statements', formData, {
      timeout: 60000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (!onUploadProgress) return;
        const total = progressEvent.total || progressEvent.loaded || 1;
        const pct = Math.min(100, Math.round((progressEvent.loaded / total) * 100));
        onUploadProgress(pct);
      },
    });
    return res.data.statement;
  },

  retryWithPassword: async (statementId, password) => {
    const res = await apiClient.post(`/statements/${statementId}/retry`, { password });
    return res.data.statement;
  },

  listStatements: async () => {
    const res = await apiClient.get('/statements');
    return res.data.statements || [];
  },

  getStatement: async (statementId) => {
    const res = await apiClient.get(`/statements/${statementId}`);
    return res.data;
  },

  getCategories: async () => {
    const res = await apiClient.get('/categories');
    return res.data.categories || [];
  },

  updateTransaction: async (statementId, txId, payload) => {
    const res = await apiClient.patch(`/statements/${statementId}/transactions/${txId}`, payload);
    return res.data.transaction;
  },

  bulkUpdateTransactions: async (statementId, payload) => {
    const res = await apiClient.patch(`/statements/${statementId}/transactions/bulk`, payload);
    return res.data;
  },

  addTransaction: async (statementId, payload) => {
    const res = await apiClient.post(`/statements/${statementId}/transactions`, payload);
    return res.data.transaction;
  },

  deleteTransaction: async (statementId, txId) => {
    const res = await apiClient.delete(`/statements/${statementId}/transactions/${txId}`);
    return res.data;
  },

  confirmStatement: async (statementId, payload = {}) => {
    const res = await apiClient.post(`/statements/${statementId}/confirm`, payload);
    return res.data;
  },

  deleteStatement: async (statementId) => {
    const res = await apiClient.delete(`/statements/${statementId}`);
    return res.data;
  },
};
