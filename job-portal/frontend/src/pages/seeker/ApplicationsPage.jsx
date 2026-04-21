import { useState, useEffect } from 'react';
import { meAPI } from '../../api/me';
import { APPLICATION_STATUSES } from '../../utils/constants';
import { formatRelativeDate, formatDate } from '../../utils/formatters';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { FileText } from 'lucide-react';
import { toast } from 'sonner';

export default function ApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    meAPI.getApplications({ page, page_size: 20 })
      .then(res => { setApplications(res.data.items || []); setTotal(res.data.total); setPages(res.data.pages); })
      .catch(console.error).finally(() => setLoading(false));
  }, [page]);

  const handleWithdraw = async (id) => {
    if (!confirm('Are you sure you want to withdraw this application?')) return;
    try {
      await meAPI.withdrawApplication(id);
      toast.success('Application withdrawn');
      setApplications(prev => prev.map(a => a.id === id ? { ...a, status: 'WITHDRAWN' } : a));
    } catch { toast.error('Failed to withdraw'); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Applications ({total})</h1>
      {applications.length === 0 ? (
        <EmptyState icon={FileText} title="No applications yet" description="Start applying to jobs!" />
      ) : (
        <div className="space-y-4">
          {applications.map(app => {
            const statusInfo = APPLICATION_STATUSES[app.status] || {};
            return (
              <div key={app.id} className="bg-white border border-gray-200 rounded-xl p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900">{app.job_title_snapshot}</h3>
                    <p className="text-sm text-gray-500">{app.company_name_snapshot} · Applied {formatRelativeDate(app.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusInfo.color || 'bg-gray-100 text-gray-600'}`}>
                      {statusInfo.label || app.status}
                    </span>
                    {app.status !== 'WITHDRAWN' && (
                      <button onClick={() => handleWithdraw(app.id)} className="text-xs text-red-500 hover:text-red-700">Withdraw</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Pagination page={page} pages={pages} onPageChange={setPage} />
    </div>
  );
}
