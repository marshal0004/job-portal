import { APPLICATION_STATUSES, EMPLOYMENT_TYPES, WORK_MODELS } from '../../utils/constants';
import { formatSalary, formatLocation, formatRelativeDate } from '../../utils/formatters';
import { MapPin, Clock, DollarSign, Bookmark, BookmarkCheck, Briefcase } from 'lucide-react';

export default function JobCard({ job, onSave, isSaved, onApply, hasApplied }) {
  const empType = EMPLOYMENT_TYPES.find(t => t.value === job.employment_type);
  const statusInfo = APPLICATION_STATUSES[job.status];

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 hover:text-blue-600 cursor-pointer truncate">
            {job.title}
          </h3>
          <p className="text-blue-600 font-medium mt-0.5">{job.company_name || 'Company'}</p>
          <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {formatLocation(job)}
            </span>
            {(job.salary_min || job.salary_max) && (
              <span className="flex items-center gap-1">
                <DollarSign className="w-4 h-4" />
                {formatSalary(job.salary_min, job.salary_max, job.salary_currency)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Briefcase className="w-4 h-4" />
              {empType?.label || job.employment_type}
            </span>
            {job.published_at && (
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {formatRelativeDate(job.published_at)}
              </span>
            )}
          </div>
          {job.required_skills && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(Array.isArray(job.required_skills) ? job.required_skills : JSON.parse(job.required_skills || '[]')).slice(0, 5).map((skill) => (
                <span key={skill} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          {job.remote_flag && (
            <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">
              Remote
            </span>
          )}
          {hasApplied && (
            <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full">
              Applied
            </span>
          )}
          {onSave && (
            <button
              onClick={(e) => { e.stopPropagation(); onSave(job.id); }}
              className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors"
            >
              {isSaved ? <BookmarkCheck className="w-5 h-5 text-blue-600" /> : <Bookmark className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
