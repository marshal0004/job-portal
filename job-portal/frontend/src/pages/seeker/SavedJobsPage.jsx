import { useState, useEffect } from 'react';
import { meAPI } from '../../api/me';
import { jobsAPI } from '../../api/jobs';
import { formatRelativeDate, formatLocation, formatSalary } from '../../utils/formatters';
import { EMPLOYMENT_TYPES } from '../../utils/constants';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { Bookmark, BookmarkCheck, MapPin, DollarSign, Briefcase, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';

export default function SavedJobsPage() {
  const [savedJobs, setSavedJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    meAPI.getSavedJobs({ page, page_size: 20 })
      .then(res => { setSavedJobs(res.data.items || []); setTotal(res.data.total); setPages(res.data.pages); })
      .catch(console.error).finally(() => setLoading(false));
  }, [page]);

  const handleUnsave = async (jobId) => {
    try {
      await jobsAPI.toggleSave(jobId);
      setSavedJobs(prev => prev.filter(s => s.job_id !== jobId));
      toast.success('Job unsaved');
    } catch { toast.error('Failed to unsave'); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Saved Jobs ({total})</h1>
      {savedJobs.length === 0 ? (
        <EmptyState icon={Bookmark} title="No saved jobs" description="Save jobs you're interested in to review later" />
      ) : (
        <div className="space-y-3">
          {savedJobs.map(saved => (
            <div key={saved.id} className="bg-white border border-gray-200 rounded-xl p-5">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-gray-900">Job #{saved.job_id}</h3>
                  <p className="text-sm text-gray-500">Saved {formatRelativeDate(saved.created_at)}</p>
                </div>
                <button onClick={() => handleUnsave(saved.job_id)} className="p-1.5 text-blue-600 hover:text-red-600">
                  <BookmarkCheck className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} pages={pages} onPageChange={setPage} />
    </div>
  );
}
