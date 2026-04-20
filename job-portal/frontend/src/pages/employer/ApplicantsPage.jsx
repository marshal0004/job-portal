import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Sidebar } from '../../components/layout/Sidebar';
import { ApplicantCard } from '../../components/employer/ApplicantCard';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { getJobApplications, updateApplicationStatus, getEmployerJob } from '../../api/employer';
import { Users, FileText, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';

function ApplicantsPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      getEmployerJob(id).catch(() => null),
      getJobApplications(id, { page, page_size: 10 }),
    ])
      .then(([jobRes, appsRes]) => {
        if (jobRes) setJob(jobRes.data);
        setApplications(appsRes.data.items || appsRes.data || []);
        setTotalPages(appsRes.data.total_pages || appsRes.data.pages || 1);
      })
      .catch(() => toast.error('Failed to load applicants'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [id, page]);

  const handleStatusChange = async (appId, status) => {
    try {
      await updateApplicationStatus(appId, status);
      toast.success('Application status updated');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update status');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {job ? `Applicants for ${job.title}` : 'Applicants'}
            </h1>
            <p className="text-gray-500 mt-1">
              Review and manage job applications
            </p>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total', count: applications.length },
              { label: 'New', count: applications.filter((a) => a.status === 'applied').length },
              { label: 'Interview', count: applications.filter((a) => a.status === 'interview').length },
              { label: 'Offered', count: applications.filter((a) => a.status === 'offered').length },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="text-center py-3">
                  <p className="text-2xl font-bold text-gray-900">{item.count}</p>
                  <p className="text-xs text-gray-500">{item.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {applications.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No applicants yet"
              description="Share your job listing to attract more candidates."
            />
          ) : (
            <>
              <div className="space-y-3">
                {applications.map((app) => (
                  <ApplicantCard
                    key={app.id}
                    application={app}
                    onStatusChange={handleStatusChange}
                  />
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

export { ApplicantsPage };
