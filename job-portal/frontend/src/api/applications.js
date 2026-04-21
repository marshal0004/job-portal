import client from './client';

export const getMyApplications = (params) => client.get('/api/v1/me/applications', { params });

export const getApplication = (id) => client.get(`/api/v1/me/applications/${id}`);

export const withdrawApplication = (id) => client.delete(`/api/v1/me/applications/${id}`);
