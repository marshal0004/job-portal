import client from './client';

const getProfile = () => client.get('/employer/profile');
const updateProfile = (data) => client.put('/employer/profile', data);
const uploadLogo = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return client.post('/employer/logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};
const getJobs = (params) => client.get('/employer/jobs', { params });
const createJob = (data) => client.post('/employer/jobs', data);
const getJob = (id) => client.get(`/employer/jobs/${id}`);
const getEmployerJob = getJob;
const getEmployerJobs = getJobs;
const getEmployerProfile = getProfile;
const updateEmployerProfile = updateProfile;
const updateJob = (id, data) => client.put(`/employer/jobs/${id}`, data);
const deleteJob = (id) => client.delete(`/employer/jobs/${id}`);
const updateJobStatus = (id, status) => client.patch(`/employer/jobs/${id}/status`, { status });
const getApplicants = (id, params) => client.get(`/employer/jobs/${id}/applications`, { params });
const getJobApplications = getApplicants;
const getJobStats = (id) => client.get(`/employer/jobs/${id}/stats`);
const updateApplicationStatus = (id, status, note) => client.patch(`/employer/applications/${id}/status`, { status, note });
const updateNotes = (id, data) => client.put(`/employer/applications/${id}/notes`, data);
const saveApplicationNotes = updateNotes;
const bulkStatusUpdate = (ids, status) => client.post('/employer/applications/bulk-status', { application_ids: ids, status });

export const employerAPI = {
  getProfile, updateProfile, uploadLogo, getJobs, createJob, getJob,
  getEmployerJob, updateJob, deleteJob, updateJobStatus, getApplicants,
  getJobApplications, getJobStats, updateApplicationStatus, updateNotes,
  saveApplicationNotes, bulkStatusUpdate,
};

export {
  getProfile, updateProfile, uploadLogo, getJobs, createJob, getJob,
  getEmployerJob, getEmployerJobs, getEmployerProfile, updateEmployerProfile,
  updateJob, deleteJob, updateJobStatus, getApplicants,
  getJobApplications, getJobStats, updateApplicationStatus, updateNotes,
  saveApplicationNotes, bulkStatusUpdate,
};
