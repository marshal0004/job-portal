import { useState, useEffect } from 'react';
import { auditAPI } from '../../api/audit';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import {
  Shield, Search, Filter, ChevronDown, ChevronUp, Clock, User,
  AlertCircle, CheckCircle2, Edit, Trash2, Plus, Eye, Download,
  Activity,
} from 'lucide-react';
import { formatRelativeDate } from '../../utils/formatters';
import { toast } from 'sonner';

const ACTION_TYPES = [
  { value: '', label: 'All Actions', color: 'bg-gray-100 text-gray-600' },
  { value: 'create', label: 'Create', color: 'bg-emerald-100 text-emerald-700', icon: Plus },
  { value: 'update', label: 'Update', color: 'bg-blue-100 text-blue-700', icon: Edit },
  { value: 'delete', label: 'Delete', color: 'bg-red-100 text-red-700', icon: Trash2 },
  { value: 'login', label: 'Login', color: 'bg-purple-100 text-purple-700', icon: User },
  { value: 'view', label: 'View', color: 'bg-gray-100 text-gray-600', icon: Eye },
  { value: 'export', label: 'Export', color: 'bg-amber-100 text-amber-700', icon: Download },
];

function getActionConfig(action) {
  if (!action) return ACTION_TYPES[0];
  const lower = action.toLowerCase();
  const match = ACTION_TYPES.find(t => lower.includes(t.value));
  return match || ACTION_TYPES[0];
}

function AuditLogRow({ log, isExpanded, onToggle }) {
  const actionConfig = getActionConfig(log.action);
  const ActionIcon = actionConfig.icon || Activity;

  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden mb-3 hover:shadow-sm transition-shadow">
      <div
        className="flex items-center gap-3 px-4 py-3 bg-white cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={onToggle}
      >
        {/* Action Type Badge */}
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${actionConfig.color}`}>
          <ActionIcon className="w-3 h-3" />
          {log.action || 'Unknown'}
        </span>

        {/* User */}
        <div className="flex items-center gap-2 min-w-0 shrink-0 w-36">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
            {(log.user_name || log.user_email || 'U').slice(0, 2).toUpperCase()}
          </div>
          <span className="text-sm text-gray-700 truncate">{log.user_name || log.user_email || 'System'}</span>
        </div>

        {/* Resource */}
        <div className="flex-1 min-w-0 hidden sm:block">
          <span className="text-sm text-gray-600 truncate block">
            {log.resource_type && <span className="font-medium text-gray-900">{log.resource_type}</span>}
            {log.resource_id && <span className="text-gray-400 ml-1">#{log.resource_id.slice(0, 8)}</span>}
          </span>
        </div>

        {/* Timestamp */}
        <span className="text-xs text-gray-400 shrink-0 hidden md:flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {log.created_at ? formatRelativeDate(log.created_at) : ''}
        </span>

        {/* Expand Toggle */}
        <button className="p-1 hover:bg-gray-100 rounded transition-colors shrink-0">
          {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-gray-500">Action:</span>
              <span className="ml-2 font-medium text-gray-900">{log.action}</span>
            </div>
            <div>
              <span className="text-gray-500">Resource:</span>
              <span className="ml-2 font-medium text-gray-900">{log.resource_type || '—'}</span>
            </div>
            <div>
              <span className="text-gray-500">Resource ID:</span>
              <span className="ml-2 font-mono text-xs text-gray-700">{log.resource_id || '—'}</span>
            </div>
            <div>
              <span className="text-gray-500">User:</span>
              <span className="ml-2 font-medium text-gray-900">{log.user_name || log.user_email || 'System'}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-gray-500">Timestamp:</span>
              <span className="ml-2 font-medium text-gray-900">{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</span>
            </div>
            {log.ip_address && (
              <div>
                <span className="text-gray-500">IP Address:</span>
                <span className="ml-2 font-mono text-xs text-gray-700">{log.ip_address}</span>
              </div>
            )}
            {log.details && (
              <div className="sm:col-span-2">
                <span className="text-gray-500">Details:</span>
                <pre className="mt-1 p-3 bg-white rounded-lg border border-gray-200 text-xs text-gray-700 overflow-x-auto max-h-48">
                  {typeof log.details === 'string' ? log.details : JSON.stringify(log.details, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedLog, setExpandedLog] = useState(null);

  // Filters
  const [actionType, setActionType] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    const params = { page, page_size: 20 };
    if (actionType) params.action = actionType;
    if (userSearch) params.user = userSearch;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;

    auditAPI.getAuditLogs(params)
      .then((res) => {
        setLogs(res.data.items || res.data || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || res.data.total_pages || 1);
      })
      .catch(() => {
        setLogs([]);
        toast.error('Failed to load audit logs');
      })
      .finally(() => setLoading(false));
  }, [actionType, userSearch, dateFrom, dateTo, page]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
            <p className="text-gray-500 mt-1">Track all platform activities and changes</p>
          </div>

          {/* Filters */}
          <Card>
            <CardContent>
              <div className="flex items-center gap-2 mb-3">
                <Filter className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-medium text-gray-700">Filters</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Action Type</label>
                  <select
                    value={actionType}
                    onChange={(e) => { setActionType(e.target.value); setPage(1); }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  >
                    {ACTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">User</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => { setUserSearch(e.target.value); setPage(1); }}
                      placeholder="Search by user..."
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Date From</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Date To</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
              {(actionType || userSearch || dateFrom || dateTo) && (
                <button
                  onClick={() => { setActionType(''); setUserSearch(''); setDateFrom(''); setDateTo(''); setPage(1); }}
                  className="mt-3 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  Clear all filters
                </button>
              )}
            </CardContent>
          </Card>

          {/* Results count */}
          <div className="text-sm text-gray-500">
            {total.toLocaleString()} log entr{total !== 1 ? 'ies' : 'y'} found
          </div>

          {/* Logs List */}
          {loading ? (
            <PageLoader />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={Shield}
              title="No audit logs found"
              description="No logs match the current filters. Try adjusting your criteria."
            />
          ) : (
            <div>
              {logs.map((log) => (
                <AuditLogRow
                  key={log.id}
                  log={log}
                  isExpanded={expandedLog === log.id}
                  onToggle={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                />
              ))}
              <Pagination page={page} pages={pages} onPageChange={setPage} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
