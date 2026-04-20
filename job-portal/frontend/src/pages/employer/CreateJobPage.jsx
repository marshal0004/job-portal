import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../../components/layout/Sidebar';
import { JobPostForm } from '../../components/employer/JobPostForm';
import { createJob } from '../../api/employer';
import { toast } from 'sonner';

function CreateJobPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (data) => {
    try {
      setLoading(true);
      const response = await createJob(data);
      toast.success('Job created successfully');
      navigate('/employer/jobs');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create job');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Post a New Job</h1>
            <p className="text-gray-500 mt-1">Create a new job listing to find the perfect candidate</p>
          </div>
          <JobPostForm onSubmit={handleSubmit} loading={loading} />
        </div>
      </div>
    </div>
  );
}

export { CreateJobPage };
