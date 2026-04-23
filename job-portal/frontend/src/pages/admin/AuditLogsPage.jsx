import { useState, useEffect } from 'react';
import { auditAPI } from '../../api/audit';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';
import {
  Shield, Search, Filter, User, Clock, AlertTriangle,
  CheckCircle2, XCircle, Info, Eye, Ban, FileText
} from 'lucide-react';

const ACTION_ICONS = {
  USER_SUSPENDED: Ban,
  USER_ACTIVATED: CheckCircle2,
  JOB_MODERATED: AlertTriangle,
  REVIEW_APPROVED: CheckCircle2,
  REVIEW_REJECTED: XCircle,
};

const ACTION_COLORS = {
  USER_SUSPENDED: 'bg-red-50 text-red-700 border-red-100',
  USER_ACTIVATED: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  JOB_MODERATED: 'bg-orange-50 text-orange-700 border-orange-100',
  REVIEW_APPROVED: 'bg-green-50 text-green-700 border-green-100',
  REVIEW_REJECTED: 'bg-red-50 text-red-700 border-red-100',
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');

  useEffect(() => {
    setLoading(true);
    auditAPI.getAuditLogs({
      page, page_size: 20,
      action: actionFilter || undefined,
      resource_type: resourceFilter || undefined,
    })
      .then(res => {
        setLogs(res.data.items || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page, actionFilter, resourceFilter]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-3">
            <Shield className="w-8 h-8 text-indigo-600" /> Audit Logs
          </h1>
          <p className="text-gray-500 mt-1">Track all administrative actions on the platform</p>
        </div>
        <span className="text-sm text-gray-400">{total} total entries</span>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6">
        <Filter className="w-4 h-4 text-gray-400" />
        <select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none">
          <option value="">All Actions</option>
          <option value="USER_SUSPENDED">User Suspended</option>
          <option value="USER_ACTIVATED">User Activated</option>
          <option value="JOB_MODERATED">Job Moderated</option>
          <option value="REVIEW_APPROVED">Review Approved</option>
          <option value="REVIEW_REJECTED">Review Rejected</option>
        </select>
        <select value={resourceFilter} onChange={(e) => { setResourceFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none">
          <option value="">All Resources</option>
          <option value="user">Users</option>
          <option value="job">Jobs</option>
          <option value="review">Reviews</option>
        </select>
      </div>

      {/* Logs Table */}
      {loading ? (
        <LoadingSpinner />
      ) : logs.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No audit logs found</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Action</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">User</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Resource</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Details</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {logs.map(log => {
                  const ActionIcon = ACTION_ICONS[log.action] || Info;
                  const actionColor = ACTION_COLORS[log.action] || 'bg-gray-50 text-gray-600 border-gray-100';
                  return (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${actionColor}`}>
                          <ActionIcon className="w-3 h-3" />
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {log.user_email || `User #${log.user_id || '?'}`}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {log.resource_type && (
                          <span className="capitalize">{log.resource_type}</span>
                        )}
                        {log.resource_id && <span className="text-gray-400 ml-1">#{log.resource_id}</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">
                        {log.details ? (
                          <span title={log.details} className="cursor-help">
                            {log.details.length > 50 ? log.details.substring(0, 50) + '...' : log.details}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pages > 1 && <Pagination page={page} pages={pages} onChange={setPage} />}
    </div>
  );
}
