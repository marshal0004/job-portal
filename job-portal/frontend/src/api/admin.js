import client from './client';

const getDashboard = () => client.get('/admin/dashboard');
const getUsers = (params) => client.get('/admin/users', { params });
const getUser = (id) => client.get(`/admin/users/${id}`);
const updateUserStatus = (id, status) => client.patch(`/admin/users/${id}/status`, { status });
const getJobs = (params) => client.get('/admin/jobs', { params });
const getJob = (id) => client.get(`/admin/jobs/${id}`);
const updateJobStatus = (id, status) => client.patch(`/admin/jobs/${id}/status`, { status });
const deleteJob = (id) => client.delete(`/admin/jobs/${id}`);
const getStats = () => client.get('/admin/stats');
const getAnalytics = () => client.get('/admin/analytics');
const getAuditLogs = (params) => client.get('/audit/logs', { params });

export const adminAPI = {
  getDashboard,
  getUsers,
  getUser,
  updateUserStatus,
  getJobs,
  getJob,
  updateJobStatus,
  deleteJob,
  getStats,
  getAnalytics,
  getAuditLogs,
};

export {
  getDashboard,
  getUsers,
  getUser,
  updateUserStatus,
  getJobs,
  getJob,
  updateJobStatus,
  deleteJob,
  getStats,
  getAnalytics,
  getAuditLogs,
};
