import client from './client';

const getAnalytics = () => client.get('/admin/analytics');
const getAuditLogs = (params) => client.get('/audit/logs', { params });

export const auditAPI = { getAnalytics, getAuditLogs };

export { getAnalytics, getAuditLogs };
