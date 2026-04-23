import client from './client';

const getViews = (params) => client.get('/profile-views', { params });
const getStats = () => client.get('/profile-views/stats');
const recordView = (userId) => client.post(`/profile-views/${userId}`);

export const profileViewsAPI = { getViews, getStats, recordView };
