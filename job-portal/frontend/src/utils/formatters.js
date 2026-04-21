import { format, formatDistanceToNow } from 'date-fns';

export function formatSalary(min, max, currency = 'USD') {
  const curr = currency === 'USD' ? '$' : currency;
  if (min && max) return `${curr}${Number(min).toLocaleString()} - ${curr}${Number(max).toLocaleString()}`;
  if (min) return `From ${curr}${Number(min).toLocaleString()}`;
  if (max) return `Up to ${curr}${Number(max).toLocaleString()}`;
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

export function formatLocation(jobOrCity, state, country) {
  // Accept either a job object or individual params
  if (typeof jobOrCity === 'object' && jobOrCity !== null) {
    const job = jobOrCity;
    if (job.remote_flag || job.work_model === 'remote') return 'Remote';
    if (job.work_model === 'hybrid') {
      const loc = [job.city, job.state, job.country].filter(Boolean).join(', ') || job.location;
      return loc ? `${loc} (Hybrid)` : 'Hybrid';
    }
    return [job.city, job.state, job.country].filter(Boolean).join(', ') || job.location || 'Location not specified';
  }
  // Individual params mode
  const parts = [jobOrCity, state, country].filter(Boolean);
  return parts.join(', ') || 'Location not specified';
}

export function formatEmploymentType(type) {
  if (!type) return '';
  const map = {
    FULL_TIME: 'Full Time',
    PART_TIME: 'Part Time',
    CONTRACT: 'Contract',
    INTERNSHIP: 'Internship',
    FREELANCE: 'Freelance',
  };
  return map[type] || type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatWorkModel(model) {
  if (!model) return '';
  const map = {
    remote: 'Remote',
    onsite: 'On-site',
    hybrid: 'Hybrid',
  };
  return map[model] || model.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase())
    .slice(0, 2)
    .join('');
}

export function truncate(str, length = 200) {
  if (!str) return '';
  return str.length > length ? str.slice(0, length) + '...' : str;
}
