import client from './client';

const getAssessments = (params) => client.get('/assessments', { params });
const getAssessment = (assessmentId) => client.get(`/assessments/${assessmentId}`);
const startAttempt = (assessmentId) => client.post(`/assessments/${assessmentId}/start`);
const submitAttempt = (attemptId, data) => client.post(`/assessments/attempts/${attemptId}/submit`, data);
const getMyAttempts = (params) => client.get('/assessments/my-attempts', { params });
const getMyBadges = () => client.get('/assessments/my-badges');

export const assessmentsAPI = { getAssessments, getAssessment, startAttempt, submitAttempt, getMyAttempts, getMyBadges };
