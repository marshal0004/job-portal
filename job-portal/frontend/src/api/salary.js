import client from './client';

const getInsights = (params) => client.get('/salary/insights', { params });
const compare = (params) => client.get('/salary/compare', { params });

export const salaryAPI = { getInsights, compare };
