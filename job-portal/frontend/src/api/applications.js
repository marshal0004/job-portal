import client from './client';

export const getMyApplications = (params) => client.get('/me/applications', { params });

export const getApplication = (id) => client.get(`/me/applications/${id}`);

export const withdrawApplication = (id) => client.delete(`/me/applications/${id}`);
