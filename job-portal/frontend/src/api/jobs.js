import client from './client';

export const jobsAPI = {
  search: (params) => client.get('/jobs', { params }),
  getJob: (id) => client.get(`/jobs/${id}`),
  apply: (id, data = {}) => client.post(`/jobs/${id}/apply`, data),
  toggleSave: (id) => client.post(`/jobs/${id}/save`),
  getSimilar: (id) => client.get(`/jobs/${id}/similar`),
};
