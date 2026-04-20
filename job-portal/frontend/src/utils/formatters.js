import { format, formatDistanceToNow } from 'date-fns';

export function formatSalary(min, max, currency = 'USD') {
  const curr = currency === 'USD' ? '$' : currency;
  if (min && max) return `${curr}${min.toLocaleString()} - ${curr}${max.toLocaleString()}`;
  if (min) return `From ${curr}${min.toLocaleString()}`;
  if (max) return `Up to ${curr}${max.toLocaleString()}`;
  return 'Salary not disclosed';
}

export function formatDate(date) {
  if (!date) return '';
  return format(new Date(date), 'MMM d, yyyy');
}

export function formatRelativeDate(date) {
  if (!date) return '';
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatLocation(job) {
  if (job.remote_flag || job.work_model === 'remote') return 'Remote';
  if (job.work_model === 'hybrid') return `${job.location} (Hybrid)`;
  return job.location || 'Location not specified';
}

export function truncate(str, length = 200) {
  if (!str) return '';
  return str.length > length ? str.slice(0, length) + '...' : str;
}
