import client from './client';

const getCareerPaths = (params) => client.get('/career/paths', { params });
const getCareerPath = (id) => client.get(`/career/paths/${id}`);
const getCareerSuggestions = () => client.get('/career/suggest');
const getSkillGap = (targetRole) => client.get('/career/skill-gap', { params: { target_role: targetRole } });
const getJobFitScore = (jobId) => client.get(`/career/job-fit/${jobId}`);
const getResumeScore = () => client.get('/career/resume-score');

export const careerAPI = {
  getCareerPaths, getCareerPath, getCareerSuggestions,
  getSkillGap, getJobFitScore, getResumeScore,
};

export { getCareerPaths, getCareerPath, getCareerSuggestions, getSkillGap, getJobFitScore, getResumeScore };
