import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { meAPI } from '../../api/me';
import { jobsAPI } from '../../api/jobs';
import { APPLICATION_STATUSES } from '../../utils/constants';
import { formatRelativeDate } from '../../utils/formatters';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { Briefcase, Bookmark, FileText, TrendingUp } from 'lucide-react';

export default function SeekerDashboard() {
  const [stats, setStats] = useState({ applications: 0, saved: 0 });
  const [recentApps, setRecentApps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      meAPI.getApplications({ page: 1, page_size: 5 }),
      meAPI.getSavedJobs({ page: 1, page_size: 1 }),
    ]).then(([appsRes, savedRes]) => {
      setRecentApps(appsRes.data.items || []);
      setStats({
        applications: appsRes.data.total || 0,
        saved: savedRes.data.total || 0,
      });
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><FileText className="w-5 h-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">Applications</p><p className="text-2xl font-bold">{stats.applications}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><Bookmark className="w-5 h-5 text-green-600" /></div>
            <div><p className="text-sm text-gray-500">Saved Jobs</p><p className="text-2xl font-bold">{stats.saved}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg"><TrendingUp className="w-5 h-5 text-purple-600" /></div>
            <div><p className="text-sm text-gray-500">Profile Views</p><p className="text-2xl font-bold">—</p></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Recent Applications</h2>
            <Link to="/seeker/applications" className="text-sm text-blue-600 hover:text-blue-700">View all</Link>
          </div>
          {recentApps.length === 0 ? (
            <p className="text-gray-500 text-sm">No applications yet. <Link to="/jobs" className="text-blue-600">Find jobs</Link></p>
          ) : (
            <div className="space-y-3">
              {recentApps.map(app => {
                const statusInfo = APPLICATION_STATUSES[app.status] || {};
                return (
                  <div key={app.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="font-medium text-gray-900">{app.job_title_snapshot}</p>
                      <p className="text-sm text-gray-500">{app.company_name_snapshot} · {formatRelativeDate(app.created_at)}</p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusInfo.color || 'bg-gray-100 text-gray-600'}`}>
                      {statusInfo.label || app.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <Link to="/jobs" className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
              <Briefcase className="w-5 h-5 text-blue-600" />
              <span className="text-gray-700">Search Jobs</span>
            </Link>
            <Link to="/seeker/profile" className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
              <FileText className="w-5 h-5 text-green-600" />
              <span className="text-gray-700">Update Profile</span>
            </Link>
            <Link to="/seeker/saved" className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
              <Bookmark className="w-5 h-5 text-purple-600" />
              <span className="text-gray-700">Saved Jobs</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
