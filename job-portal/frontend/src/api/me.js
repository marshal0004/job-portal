import client from './client';

export const meAPI = {
  getMe: () => client.get('/me'),
  updateProfile: (data) => client.put('/me/profile', data),
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return client.post('/me/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteResume: () => client.delete('/me/resume'),
  getApplications: (params) => client.get('/me/applications', { params }),
  getApplication: (id) => client.get(`/me/applications/${id}`),
  withdrawApplication: (id) => client.delete(`/me/applications/${id}`),
  getSavedJobs: (params) => client.get('/me/saved-jobs', { params }),
  getNotifications: (params) => client.get('/me/notifications', { params }),
  markNotificationsRead: (ids) => client.post('/me/notifications/mark-read', { notification_ids: ids }),
  getUnreadCount: () => client.get('/me/notifications/count'),
  getAlerts: () => client.get('/me/alerts'),
  createAlert: (data) => client.post('/me/alerts', data),
  updateAlert: (id, data) => client.put(`/me/alerts/${id}`, data),
  deleteAlert: (id) => client.delete(`/me/alerts/${id}`),
  exportData: () => client.get('/me/export'),
  deleteAccount: () => client.delete('/me'),
};
