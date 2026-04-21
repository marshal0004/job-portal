import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Building2, MapPin, Globe, Users, ArrowLeft, Briefcase } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import JobCard from '../../components/jobs/JobCard';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { jobsAPI } from '../../api/jobs';
import { toast } from 'sonner';

export default function CompanyPage() {
  const { id } = useParams();
  const [company, setCompany] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      jobsAPI.getCompany(id),
      jobsAPI.search({ company_id: id, page_size: 10 }),
    ])
      .then(([companyRes, jobsRes]) => {
        setCompany(companyRes.data);
        setJobs(jobsRes.data.items || jobsRes.data || []);
      })
      .catch(() => toast.error('Failed to load company'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader />;
  if (!company) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <EmptyState icon={Building2} title="Company not found" />
        <Link to="/companies">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Companies
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/companies"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Companies
      </Link>

      {/* Company Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 lg:p-8 mb-8">
        <div className="flex items-start gap-4">
          {company.logo ? (
            <img
              src={company.logo}
              alt={company.name}
              className="h-16 w-16 rounded-xl object-cover"
            />
          ) : (
            <div className="h-16 w-16 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
              <Building2 className="h-8 w-8 text-blue-600" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{company.name}</h1>
            {company.industry && (
              <Badge className="mt-1">{company.industry}</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mt-4 text-sm text-gray-500">
          {company.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {company.location}
            </span>
          )}
          {company.website && (
            <a
              href={company.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-blue-600 hover:underline"
            >
              <Globe className="h-4 w-4" />
              Website
            </a>
          )}
          {company.size && (
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {company.size} employees
            </span>
          )}
        </div>

        {company.description && (
          <p className="mt-4 text-gray-600 leading-relaxed">{company.description}</p>
        )}
      </div>

      {/* Active Jobs */}
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Briefcase className="h-5 w-5" />
          Active Jobs ({jobs.length})
        </h2>
        {jobs.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No active jobs"
            description="This company doesn't have any active job listings right now."
          />
        ) : (
          <div className="grid gap-4">
            {jobs.map((job) => (
              <Link key={job.id} to={`/jobs/${job.id}`}>
                <JobCard job={job} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
