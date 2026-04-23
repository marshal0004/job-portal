import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import { Briefcase, MapPin, DollarSign, Clock, ChevronRight } from 'lucide-react';
import { formatSalary, formatLocation, formatRelativeDate, formatEmploymentType } from '../../utils/formatters';
import LoadingSpinner from '../ui/LoadingSpinner';

export default function SimilarJobs({ jobId }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!jobId) return;
    setLoading(true);
    jobsAPI.getSimilarJobs(jobId)
      .then((res) => setJobs(res.data.items || res.data || []))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, [jobId]);

  if (loading) return <LoadingSpinner size="sm" />;
  if (jobs.length === 0) return null;

  return (
    <div className="mt-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
        <Briefcase className="h-5 w-5 text-indigo-600" />
        Similar Jobs
      </h2>
      <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-gray-50">
        {jobs.map((job) => (
          <Link
            key={job.id}
            to={`/jobs/${job.id}`}
            className="flex-shrink-0 w-72 bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-indigo-100 transition-all group"
          >
            <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors line-clamp-1 mb-1">
              {job.title}
            </h3>
            <p className="text-sm text-indigo-600 font-medium mb-2">
              {job.company_name || 'Company'}
            </p>
            <div className="flex flex-wrap gap-2 mb-3 text-xs text-gray-500">
              {formatLocation(job) !== 'Location not specified' && (
                <span className="flex items-center gap-1 bg-gray-50 px-2 py-1 rounded-md">
                  <MapPin className="w-3 h-3" />{formatLocation(job)}
                </span>
              )}
              {(job.salary_min || job.salary_max) && (
                <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md font-medium">
                  <DollarSign className="w-3 h-3" />{formatSalary(job.salary_min, job.salary_max)}
                </span>
              )}
              <span className="flex items-center gap-1 bg-gray-50 px-2 py-1 rounded-md">
                <Briefcase className="w-3 h-3" />{formatEmploymentType(job.employment_type)}
              </span>
            </div>
            {job.published_at && (
              <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                <span className="flex items-center gap-1 text-xs text-gray-400">
                  <Clock className="w-3 h-3" />{formatRelativeDate(job.published_at)}
                </span>
                <ChevronRight className="w-3 h-3 text-gray-300 group-hover:text-indigo-600 transition-colors" />
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
