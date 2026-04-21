import { useState, useEffect } from 'react';
import { employerAPI } from '../../api/employer';
import { meAPI } from '../../api/me';
import { JOB_STATUSES, APPLICATION_STATUSES } from '../../utils/constants';
import { formatRelativeDate } from '../../utils/formatters';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { Link } from 'react-router-dom';
import { Briefcase, Users, FileText, Plus } from 'lucide-react';

export default function EmployerDashboard() {
  const [jobs, setJobs] = useState([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    employerAPI.getJobs({ page: 1, page_size: 10 })
      .then(res => { setJobs(res.data.items || []); setTotalJobs(res.data.total); })
      .catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  const activeJobs = jobs.filter(j => j.status === 'PUBLISHED').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Employer Dashboard</h1>
        <Link to="/employer/jobs/new" className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <Plus className="w-4 h-4" /> Post Job
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Briefcase className="w-5 h-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">Active Jobs</p><p className="text-2xl font-bold">{activeJobs}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><FileText className="w-5 h-5 text-green-600" /></div>
            <div><p className="text-sm text-gray-500">Total Jobs</p><p className="text-2xl font-bold">{totalJobs}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg"><Users className="w-5 h-5 text-purple-600" /></div>
            <div><p className="text-sm text-gray-500">Total Applicants</p><p className="text-2xl font-bold">{jobs.reduce((s, j) => s + (j.apply_count || 0), 0)}</p></div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Your Jobs</h2>
        </div>
        {jobs.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No jobs posted yet. <Link to="/employer/jobs/new" className="text-blue-600">Post your first job</Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobs.map(job => {
              const statusInfo = JOB_STATUSES[job.status] || {};
              return (
                <div key={job.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                  <div>
                    <h3 className="font-medium text-gray-900">{job.title}</h3>
                    <p className="text-sm text-gray-500">{job.location} · {job.apply_count} applicants · {formatRelativeDate(job.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusInfo.color || 'bg-gray-100 text-gray-600'}`}>
                      {statusInfo.label || job.status}
                    </span>
                    {job.status === 'PUBLISHED' && (
                      <Link to={`/employer/jobs/${job.id}/applicants`} className="text-sm text-blue-600 hover:text-blue-700">
                        View Applicants
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
