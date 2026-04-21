import client from './client';

export const getNotifications = (params) => client.get('/api/v1/me/notifications', { params });

export const markNotificationsRead = (ids) =>
  client.post('/api/v1/me/notifications/mark-read', { ids });

export const getUnreadCount = () => client.get('/api/v1/me/notifications/count');

export const getAlerts = () => client.get('/api/v1/me/alerts');

export const createAlert = (data) => client.post('/api/v1/me/alerts', data);

export const deleteAlert = (id) => client.delete(`/api/v1/me/alerts/${id}`);
