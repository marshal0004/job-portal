import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { getEmployerJobs, deleteJob, updateJobStatus } from '../../api/employer';
import { Briefcase, Plus, Edit, Trash2, Eye, Pause, Play, XCircle } from 'lucide-react';
import { formatDate, formatEmploymentType } from '../../utils/formatters';
import { toast } from 'sonner';

function JobsListPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchJobs = () => {
    setLoading(true);
    getEmployerJobs({ page, page_size: 10 })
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

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      setDeleting(true);
      await deleteJob(deleteId);
      toast.success('Job deleted');
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to delete');
    } finally {
      setDeleting(false);
      setDeleteId(null);
    }
  };

  const handleStatusChange = async (jobId, newStatus) => {
    try {
      await updateJobStatus(jobId, newStatus);
      toast.success(`Job ${newStatus}`);
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update status');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">My Jobs</h1>
              <p className="text-gray-500 mt-1">Manage your job listings</p>
            </div>
            <Link to="/employer/jobs/new">
              <Button>
                <Plus className="h-4 w-4 mr-1" /> Post Job
              </Button>
            </Link>
          </div>

          {loading ? (
            <PageLoader />
          ) : jobs.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No jobs posted"
              description="Start by posting your first job listing."
              action={
                <Link to="/employer/jobs/new">
                  <Button>Post Your First Job</Button>
                </Link>
              }
            />
          ) : (
            <>
              <div className="space-y-3">
                {jobs.map((job) => (
                  <Card key={job.id}>
                    <CardContent>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/employer/jobs/${job.id}/applicants`}
                            className="text-base font-semibold text-gray-900 hover:text-blue-600 transition-colors"
                          >
                            {job.title}
                          </Link>
                          <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                            <span>{formatEmploymentType(job.employment_type)}</span>
                            <span>·</span>
                            <span>{job.applicants_count || job.application_count || 0} applicants</span>
                            <span>·</span>
                            <span>Posted {formatDate(job.created_at)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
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
                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                        <Link to={`/employer/jobs/${job.id}/edit`}>
                          <Button variant="outline" size="sm">
                            <Edit className="h-3 w-3 mr-1" /> Edit
                          </Button>
                        </Link>
                        <Link to={`/employer/jobs/${job.id}/applicants`}>
                          <Button variant="outline" size="sm">
                            <Eye className="h-3 w-3 mr-1" /> Applicants
                          </Button>
                        </Link>
                        {job.status === 'draft' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleStatusChange(job.id, 'published')}
                          >
                            <Play className="h-3 w-3 mr-1" /> Publish
                          </Button>
                        )}
                        {job.status === 'published' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(job.id, 'paused')}
                            >
                              <Pause className="h-3 w-3 mr-1" /> Pause
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(job.id, 'closed')}
                            >
                              <XCircle className="h-3 w-3 mr-1" /> Close
                            </Button>
                          </>
                        )}
                        {job.status === 'draft' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:text-red-700"
                            onClick={() => setDeleteId(job.id)}
                          >
                            <Trash2 className="h-3 w-3 mr-1" /> Delete
                          </Button>
                        )}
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

      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Job"
        message="Are you sure you want to delete this job? This action cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}

export { JobsListPage };
