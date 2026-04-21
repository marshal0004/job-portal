import client from './client';

const getMe = () => client.get('/me');
const updateProfile = (data) => client.put('/me/profile', data);
const uploadResume = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return client.post('/me/resume', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};
const deleteResume = () => client.delete('/me/resume');
const getApplications = (params) => client.get('/me/applications', { params });
const getApplication = (id) => client.get(`/me/applications/${id}`);
const withdrawApplication = (id) => client.delete(`/me/applications/${id}`);
const getSavedJobs = (params) => client.get('/me/saved-jobs', { params });
const getNotifications = (params) => client.get('/me/notifications', { params });
const markNotificationsRead = (ids) => client.post('/me/notifications/mark-read', { notification_ids: ids });
const getUnreadCount = () => client.get('/me/notifications/count');
const getAlerts = () => client.get('/me/alerts');
const createAlert = (data) => client.post('/me/alerts', data);
const updateAlert = (id, data) => client.put(`/me/alerts/${id}`, data);
const deleteAlert = (id) => client.delete(`/me/alerts/${id}`);
const exportData = () => client.get('/me/export');
const deleteAccount = () => client.delete('/me');

export const meAPI = {
  getMe, updateProfile, uploadResume, deleteResume, getApplications,
  getApplication, withdrawApplication, getSavedJobs, getNotifications,
  markNotificationsRead, getUnreadCount, getAlerts, createAlert,
  updateAlert, deleteAlert, exportData, deleteAccount,
};

export {
  getMe, updateProfile, uploadResume, deleteResume, getApplications,
  getApplication, withdrawApplication, getSavedJobs, getNotifications,
  markNotificationsRead, getUnreadCount, getAlerts, createAlert,
  updateAlert, deleteAlert, exportData, deleteAccount,
};
