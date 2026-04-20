import client from './client';

export const employerAPI = {
  getProfile: () => client.get('/employer/profile'),
  updateProfile: (data) => client.put('/employer/profile', data),
  uploadLogo: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return client.post('/employer/logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getJobs: (params) => client.get('/employer/jobs', { params }),
  createJob: (data) => client.post('/employer/jobs', data),
  getJob: (id) => client.get(`/employer/jobs/${id}`),
  updateJob: (id, data) => client.put(`/employer/jobs/${id}`, data),
  deleteJob: (id) => client.delete(`/employer/jobs/${id}`),
  updateJobStatus: (id, status) => client.patch(`/employer/jobs/${id}/status`, { status }),
  getApplicants: (id, params) => client.get(`/employer/jobs/${id}/applications`, { params }),
  getJobStats: (id) => client.get(`/employer/jobs/${id}/stats`),
  updateApplicationStatus: (id, status, note) => client.patch(`/employer/applications/${id}/status`, { status, note }),
  updateNotes: (id, data) => client.put(`/employer/applications/${id}/notes`, data),
  bulkStatusUpdate: (ids, status) => client.post('/employer/applications/bulk-status', { application_ids: ids, status }),
};
