import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import { MapPin, DollarSign, Briefcase, ArrowRight } from 'lucide-react';
import { formatSalary, formatLocation, formatEmploymentType, formatRelativeDate } from '../../utils/formatters';

export default function SimilarJobs({ jobId }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!jobId) return;
    jobsAPI.getSimilarJobs(jobId)
      .then(res => setJobs(res.data.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [jobId]);

  if (loading) return null;
  if (jobs.length === 0) return null;

  return (
    <div className="mt-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4">Similar Jobs</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {jobs.map(job => (
          <Link key={job.id} to={`/jobs/${job.id}`} className="group block">
            <div className="h-full bg-white border border-gray-100 rounded-xl p-4 hover:shadow-lg hover:border-indigo-100 transition-all">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-gray-900 text-sm group-hover:text-indigo-600 transition-colors line-clamp-1">{job.title}</h3>
                {job.remote_flag && (
                  <span className="px-1.5 py-0.5 bg-green-50 text-green-700 rounded text-xs font-medium shrink-0">Remote</span>
                )}
              </div>
              <p className="text-indigo-600 text-xs font-medium mb-2">{job.company_name || 'Company'}</p>
              <div className="flex flex-wrap gap-1.5">
                {job.location && (
                  <span className="flex items-center gap-0.5 text-xs text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded">
                    <MapPin className="w-3 h-3" />{job.location}
                  </span>
                )}
                {(job.salary_min || job.salary_max) && (
                  <span className="flex items-center gap-0.5 text-xs text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-medium">
                    <DollarSign className="w-3 h-3" />{formatSalary(job.salary_min, job.salary_max)}
                  </span>
                )}
                <span className="flex items-center gap-0.5 text-xs text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded">
                  <Briefcase className="w-3 h-3" />{formatEmploymentType(job.employment_type)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
