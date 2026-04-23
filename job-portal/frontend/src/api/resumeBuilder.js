import client from './client';

const getResumes = () => client.get('/resumes');
const getResume = (resumeId) => client.get(`/resumes/${resumeId}`);
const createResume = (data) => client.post('/resumes', data);
const updateResume = (resumeId, data) => client.put(`/resumes/${resumeId}`, data);
const deleteResume = (resumeId) => client.delete(`/resumes/${resumeId}`);
const calculateAtsScore = (resumeId) => client.post(`/resumes/${resumeId}/ats-score`);
const setPrimary = (resumeId) => client.put(`/resumes/${resumeId}/set-primary`);

export const resumeBuilderAPI = { getResumes, getResume, createResume, updateResume, deleteResume, calculateAtsScore, setPrimary };
