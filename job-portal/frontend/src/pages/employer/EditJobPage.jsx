import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Sidebar } from '../../components/layout/Sidebar';
import { JobPostForm } from '../../components/employer/JobPostForm';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { getEmployerJob, updateJob } from '../../api/employer';
import { toast } from 'sonner';

export default function EditJobPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getEmployerJob(jobId)
      .then((res) => setJob(res.data))
      .catch(() => {
        toast.error('Failed to load job');
        navigate('/employer/jobs');
      })
      .finally(() => setLoading(false));
  }, [jobId, navigate]);

  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      await updateJob(jobId, data);
      toast.success('Job updated successfully');
      navigate('/employer/jobs');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update job');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;
  if (!job) return null;

  const initialValues = {
    title: job.title || '',
    description: job.description || '',
    employment_type: job.employment_type || '',
    work_model: job.work_model || '',
    experience_level: job.experience_level || '',
    city: job.city || '',
    state: job.state || '',
    country: job.country || '',
    salary_min: job.salary_min ? String(job.salary_min) : '',
    salary_max: job.salary_max ? String(job.salary_max) : '',
    requirements: job.requirements || '',
    benefits: job.benefits || '',
    deadline: job.deadline ? job.deadline.split('T')[0] : '',
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Edit Job</h1>
            <p className="text-gray-500 mt-1">Update your job listing details</p>
          </div>
          <JobPostForm
            initialValues={initialValues}
            onSubmit={handleSubmit}
            loading={saving}
          />
        </div>
      </div>
    </div>
  );
}


