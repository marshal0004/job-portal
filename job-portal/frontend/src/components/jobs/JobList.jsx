import { JobCard } from './JobCard';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { EmptyState } from '../ui/EmptyState';
import { Pagination } from '../ui/Pagination';
import { Briefcase } from 'lucide-react';

function JobList({ jobs, loading, pagination, onPageChange }) {
  if (loading) {
    return <LoadingSpinner className="py-12" size="lg" />;
  }

  if (!jobs || jobs.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title="No jobs found"
        description="Try adjusting your search or filters to find more opportunities."
      />
    );
  }

  return (
    <div>
      <div className="grid gap-4">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.total_pages}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}

export { JobList };
