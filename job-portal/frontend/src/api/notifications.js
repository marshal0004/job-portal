import client from './client';

export const getNotifications = (params) => client.get('/me/notifications', { params });

export const markNotificationsRead = (ids) =>
  client.post('/me/notifications/mark-read', { notification_ids: ids });

export const getUnreadCount = () => client.get('/me/notifications/count');

export const getAlerts = () => client.get('/me/alerts');

export const createAlert = (data) => client.post('/me/alerts', data);

export const updateAlert = (id, data) => client.put(`/me/alerts/${id}`, data);

export const deleteAlert = (id) => client.delete(`/me/alerts/${id}`);
