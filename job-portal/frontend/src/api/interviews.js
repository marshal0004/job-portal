import client from './client';

const getInterviewReviews = (employerId, params) => client.get(`/interviews/company/${employerId}`, { params });
const getInterviewSummary = (employerId) => client.get(`/interviews/company/${employerId}/summary`);
const getInterviewReview = (id) => client.get(`/interviews/${id}`);
const createInterviewReview = (data) => client.post('/interviews', data);
const updateInterviewReview = (id, data) => client.put(`/interviews/${id}`, data);
const deleteInterviewReview = (id) => client.delete(`/interviews/${id}`);

export const interviewsAPI = {
  getInterviewReviews, getInterviewSummary, getInterviewReview,
  createInterviewReview, updateInterviewReview, deleteInterviewReview,
};

export { getInterviewReviews, getInterviewSummary, getInterviewReview, createInterviewReview, updateInterviewReview, deleteInterviewReview };
