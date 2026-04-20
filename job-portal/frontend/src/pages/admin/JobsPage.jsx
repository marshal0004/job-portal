import { useState, useEffect } from 'react';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import client from '../../api/client';
import { Briefcase, Building2 } from 'lucide-react';
import { formatDate, formatEmploymentType } from '../../utils/formatters';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';

function AdminJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchJobs = () => {
    setLoading(true);
    client
      .get('/api/v1/admin/jobs', { params: { page, page_size: 12 } })
      .then((res) => {
        setJobs(res.data.items || res.data || []);
        setTotalPages(res.data.total_pages || res.data.pages || 1);
      })
      .catch(() => toast.error('Failed to load jobs'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchJobs();
  }, [page]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">All Jobs</h1>
            <p className="text-gray-500 mt-1">Moderate and manage job listings</p>
          </div>

          {loading ? (
            <PageLoader />
          ) : jobs.length === 0 ? (
            <EmptyState icon={Briefcase} title="No jobs found" />
          ) : (
            <>
              <div className="space-y-3">
                {jobs.map((job) => (
                  <Card key={job.id}>
                    <CardContent>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/jobs/${job.id}`}
                            className="text-base font-semibold text-gray-900 hover:text-blue-600 transition-colors"
                          >
                            {job.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
                            <Building2 className="h-4 w-4 flex-shrink-0" />
                            <span>{job.company_name || 'Company'}</span>
                            <span>·</span>
                            <span>{formatEmploymentType(job.employment_type)}</span>
                            <span>·</span>
                            <span>Posted {formatDate(job.created_at)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              job.status === 'published'
                                ? 'success'
                                : job.status === 'closed'
                                ? 'danger'
                                : 'default'
                            }
                          >
                            {job.status}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export { AdminJobsPage };
