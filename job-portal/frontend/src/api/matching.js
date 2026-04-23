import client from './client';

const getMatchedJobs = (params) => client.get('/matching/jobs', { params });
const getInsights = () => client.get('/matching/insights');
const getJobFit = (jobId) => client.get(`/matching/jobs/${jobId}/fit`);
const easyApply = (jobId) => client.post(`/jobs/${jobId}/easy-apply`);

export const matchingAPI = { getMatchedJobs, getInsights, getJobFit, easyApply };
