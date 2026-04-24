import client from './client';

const search = (params) => client.get('/jobs', { params });
const getJob = (id) => client.get(`/jobs/${id}`);
const apply = (id, data = {}) => client.post(`/jobs/${id}/apply`, data);
const easyApply = (id) => client.post(`/jobs/${id}/easy-apply`);
const toggleSave = (id) => client.post(`/jobs/${id}/save`);
const getSimilar = (id) => client.get(`/jobs/${id}/similar`);
const getCompanies = (params) => client.get('/companies', { params });
const getCompany = (id) => client.get(`/companies/${id}`);
const getSimilarJobs = (jobId) => client.get(`/jobs/${jobId}/similar`);
const getSuggestions = (q) => client.get(`/jobs/suggestions`, { params: { q } });
const shareJob = (jobId, platform) => client.post(`/jobs/${jobId}/share`, { platform });

export const jobsAPI = { search, getJob, apply, easyApply, toggleSave, getSimilar, getCompanies, getCompany, getSimilarJobs, getSuggestions, shareJob };

export { search, getJob, apply, easyApply, toggleSave, getSimilar, getCompanies, getCompany, getSimilarJobs, getSuggestions, shareJob };
