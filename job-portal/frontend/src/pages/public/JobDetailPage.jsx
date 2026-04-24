import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Building2,
  Bookmark,
  BookmarkCheck,
  ArrowLeft,
  Briefcase,
  DollarSign,
  Calendar,
  Wifi,
  Eye,
  Zap,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { SalaryBadge } from '../../components/jobs/SalaryBadge';
import { EmploymentTypeBadge } from '../../components/jobs/EmploymentTypeBadge';
import { RemoteBadge } from '../../components/jobs/RemoteBadge';
import SimilarJobs from '../../components/jobs/SimilarJobs';
import SocialShare from '../../components/jobs/SocialShare';
import JobFitScore from '../../components/jobs/JobFitScore';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { jobsAPI } from '../../api/jobs';
import useAuthStore from '../../store/authStore';
import {
  formatDate,
  formatSalary,
  formatEmploymentType,
  formatLocation,
  formatWorkModel,
  formatRelativeDate,
} from '../../utils/formatters';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS } from '../../utils/constants';
import { toast } from 'sonner';

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, userRole } = useAuthStore();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [easyApplying, setEasyApplying] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLoading(true);
    jobsAPI.getJob(id)
      .then((res) => {
        setJob(res.data);
        setSaved(res.data.is_saved || false);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleApply = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      setApplying(true);
      await jobsAPI.apply(id);
      toast.success('Application submitted!');
      setJob((prev) => ({ ...prev, has_applied: true }));
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to apply');
    } finally {
      setApplying(false);
    }
  };

  const handleEasyApply = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      setEasyApplying(true);
      await jobsAPI.easyApply(id);
      toast.success('Easy Apply submitted! Your profile data was used to apply.');
      setJob((prev) => ({ ...prev, has_applied: true }));
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to easy apply');
    } finally {
      setEasyApplying(false);
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const res = await jobsAPI.toggleSave(id);
      const newSaved = !saved;
      setSaved(newSaved);
      toast.success(newSaved ? 'Job saved' : 'Job unsaved');
    } catch {
      toast.error('Failed to save job');
    }
  };

  if (loading) return <PageLoader />;
  if (!job) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <EmptyState icon={Briefcase} title="Job not found" description="This job may have been removed or doesn't exist." />
        <Link to="/jobs">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Jobs
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Jobs
      </Link>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-xl border border-gray-200 p-6 lg:p-8">
            <div className="flex items-start gap-4 mb-6">
              <div className="h-14 w-14 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-7 w-7 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
                    <p className="text-lg text-gray-600 mt-1">
                      {job.company_name || job.company?.name || 'Company'}
                    </p>
                  </div>
                  <SocialShare jobId={id} jobTitle={job.title} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-6">
              <SalaryBadge min={job.salary_min} max={job.salary_max} />
              <EmploymentTypeBadge type={job.employment_type} />
              <RemoteBadge model={job.work_model} />
              {job.experience_level && (
                <Badge variant="purple">
                  {EXPERIENCE_LEVELS.find(e => e.value === job.experience_level)?.label || job.experience_level.replace(/_/g, ' ')}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-6">
              {formatLocation(job) && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {formatLocation(job)}
                </span>
              )}
              {job.published_at && (
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  Posted {formatRelativeDate(job.published_at)}
                </span>
              )}
              {job.deadline && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  Deadline: {formatDate(job.deadline)}
                </span>
              )}
              {job.views_count !== undefined && (
                <span className="flex items-center gap-1">
                  <Eye className="h-4 w-4" />
                  {job.views_count.toLocaleString()} views
                </span>
              )}
            </div>

            {/* Job Fit Score */}
            <div className="mb-6">
              <JobFitScore jobId={id} />
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3 mb-8">
              {isAuthenticated && userRole === 'JOB_SEEKER' && !job.has_applied && (
                <>
                  <Button
                    size="lg"
                    onClick={handleEasyApply}
                    loading={easyApplying}
                    className="gap-1.5"
                  >
                    <Zap className="h-4 w-4" />
                    Easy Apply
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={handleApply}
                    loading={applying}
                  >
                    Apply Now
                  </Button>
                </>
              )}
              {isAuthenticated && userRole === 'JOB_SEEKER' && job.has_applied && (
                <Button
                  size="lg"
                  disabled
                  variant="secondary"
                >
                  Already Applied
                </Button>
              )}
              {!isAuthenticated && (
                <Link to="/login">
                  <Button size="lg">Login to Apply</Button>
                </Link>
              )}
              {isAuthenticated && userRole === 'JOB_SEEKER' && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleSave}
                >
                  {saved ? (
                    <BookmarkCheck className="h-4 w-4 mr-1 text-blue-600" />
                  ) : (
                    <Bookmark className="h-4 w-4 mr-1" />
                  )}
                  {saved ? 'Saved' : 'Save Job'}
                </Button>
              )}
            </div>

            {/* Description */}
            <div className="prose prose-sm max-w-none">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">Job Description</h2>
              <div className="text-gray-600 whitespace-pre-wrap text-sm leading-relaxed">
                {job.description}
              </div>

              {job.requirements && (
                <>
                  <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">Requirements</h2>
                  <div className="text-gray-600 whitespace-pre-wrap text-sm leading-relaxed">
                    {job.requirements}
                  </div>
                </>
              )}

              {job.benefits && (
                <>
                  <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">Benefits</h2>
                  <div className="text-gray-600 whitespace-pre-wrap text-sm leading-relaxed">
                    {job.benefits}
                  </div>
                </>
              )}

              {job.required_skills && (
                <>
                  <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">Required Skills</h2>
                  <div className="flex flex-wrap gap-2">
                    {(Array.isArray(job.required_skills) ? job.required_skills : JSON.parse(job.required_skills || '[]')).map(skill => (
                      <span key={skill} className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm">{skill}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Similar Jobs */}
          <SimilarJobs jobId={id} />
        </div>

        {/* Sidebar */}
        <div className="lg:w-80 flex-shrink-0 space-y-4">
          <Card>
            <CardContent>
              <div className="text-center mb-4">
                <div className="h-16 w-16 rounded-xl bg-blue-50 flex items-center justify-center mx-auto mb-3">
                  <Building2 className="h-8 w-8 text-blue-600" />
                </div>
                <h3 className="font-semibold text-gray-900">
                  {job.company_name || job.company?.name || 'Company'}
                </h3>
              </div>
              {job.company?.description && (
                <p className="text-sm text-gray-500 line-clamp-4 mb-4">
                  {job.company.description}
                </p>
              )}
              {job.company?.id && (
                <Link to={`/companies/${job.company.id}`}>
                  <Button variant="outline" className="w-full" size="sm">
                    View Company
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h3 className="font-semibold text-gray-900 mb-3">Job Overview</h3>
              <ul className="space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-500">Salary:</span>
                  <span className="font-medium text-gray-900">
                    {formatSalary(job.salary_min, job.salary_max)}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-500">Type:</span>
                  <span className="font-medium text-gray-900">
                    {formatEmploymentType(job.employment_type)}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Wifi className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-500">Model:</span>
                  <span className="font-medium text-gray-900">
                    {formatWorkModel(job.work_model)}
                  </span>
                </li>
                {formatLocation(job) !== 'Location not specified' && (
                  <li className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-500">Location:</span>
                    <span className="font-medium text-gray-900">
                      {formatLocation(job)}
                    </span>
                  </li>
                )}
                {job.published_at && (
                  <li className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-500">Posted:</span>
                    <span className="font-medium text-gray-900">
                      {formatRelativeDate(job.published_at)}
                    </span>
                  </li>
                )}
                {job.apply_count !== undefined && (
                  <li className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-500">Applicants:</span>
                    <span className="font-medium text-gray-900">{job.apply_count}</span>
                  </li>
                )}
                {job.views_count !== undefined && (
                  <li className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-500">Views:</span>
                    <span className="font-medium text-gray-900">{job.views_count.toLocaleString()}</span>
                  </li>
                )}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
