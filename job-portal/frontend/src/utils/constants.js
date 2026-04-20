const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const EMPLOYMENT_TYPES = [
  { value: 'FULL_TIME', label: 'Full Time' },
  { value: 'PART_TIME', label: 'Part Time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'FREELANCE', label: 'Freelance' },
];

export const EXPERIENCE_LEVELS = [
  { value: 'ENTRY', label: 'Entry Level' },
  { value: 'MID', label: 'Mid Level' },
  { value: 'SENIOR', label: 'Senior' },
  { value: 'LEAD', label: 'Lead' },
  { value: 'EXECUTIVE', label: 'Executive' },
];

export const WORK_MODELS = [
  { value: 'onsite', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
];

export const JOB_STATUSES = {
  DRAFT: { label: 'Draft', color: 'bg-gray-100 text-gray-700' },
  PUBLISHED: { label: 'Published', color: 'bg-green-100 text-green-700' },
  CLOSED: { label: 'Closed', color: 'bg-red-100 text-red-700' },
  EXPIRED: { label: 'Expired', color: 'bg-yellow-100 text-yellow-700' },
};

export const APPLICATION_STATUSES = {
  APPLIED: { label: 'Applied', color: 'bg-blue-100 text-blue-700' },
  VIEWED: { label: 'Viewed', color: 'bg-purple-100 text-purple-700' },
  SHORTLISTED: { label: 'Shortlisted', color: 'bg-indigo-100 text-indigo-700' },
  INTERVIEW: { label: 'Interview', color: 'bg-yellow-100 text-yellow-700' },
  OFFER: { label: 'Offer', color: 'bg-green-100 text-green-700' },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
  HIRED: { label: 'Hired', color: 'bg-emerald-100 text-emerald-700' },
  WITHDRAWN: { label: 'Withdrawn', color: 'bg-gray-100 text-gray-700' },
};

export const COMPANY_SIZES = [
  '1-10', '11-50', '51-200', '201-1000', '1000+',
];

export { API_BASE_URL };
