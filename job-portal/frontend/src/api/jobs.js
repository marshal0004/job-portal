import client from './client';

const search = (params) => client.get('/jobs', { params });
const getJob = (id) => client.get(`/jobs/${id}`);
const apply = (id, data = {}) => client.post(`/jobs/${id}/apply`, data);
const toggleSave = (id) => client.post(`/jobs/${id}/save`);
const getSimilar = (id) => client.get(`/jobs/${id}/similar`);
const getCompanies = (params) => client.get('/companies', { params });
const getCompany = (id) => client.get(`/companies/${id}`);

export const jobsAPI = { search, getJob, apply, toggleSave, getSimilar, getCompanies, getCompany };

export { search, getJob, apply, toggleSave, getSimilar, getCompanies, getCompany };
