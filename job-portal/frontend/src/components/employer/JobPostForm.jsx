import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import {
  EMPLOYMENT_TYPES,
  WORK_MODELS,
  EXPERIENCE_LEVELS,
} from '../../utils/constants';

const jobSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(50, 'Description must be at least 50 characters'),
  employment_type: z.string().min(1, 'Select employment type'),
  work_model: z.string().min(1, 'Select work model'),
  experience_level: z.string().min(1, 'Select experience level'),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  salary_min: z.string().optional(),
  salary_max: z.string().optional(),
  requirements: z.string().optional(),
  benefits: z.string().optional(),
  deadline: z.string().optional(),
});

function JobPostForm({ initialValues, onSubmit, loading }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(jobSchema),
    defaultValues: initialValues || {
      title: '',
      description: '',
      employment_type: '',
      work_model: '',
      experience_level: '',
      city: '',
      state: '',
      country: '',
      salary_min: '',
      salary_max: '',
      requirements: '',
      benefits: '',
      deadline: '',
    },
  });

  const processSubmit = (data) => {
    const processed = {
      ...data,
      salary_min: data.salary_min ? Number(data.salary_min) : undefined,
      salary_max: data.salary_max ? Number(data.salary_max) : undefined,
    };
    onSubmit(processed);
  };

  return (
    <form onSubmit={handleSubmit(processSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Job Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Job Title *"
            id="title"
            placeholder="e.g. Senior Frontend Developer"
            error={errors.title?.message}
            {...register('title')}
          />

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Job Description *
            </label>
            <textarea
              id="description"
              rows={8}
              placeholder="Describe the role, responsibilities, and what makes it a great opportunity..."
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Employment Type *"
              id="employment_type"
              error={errors.employment_type?.message}
              {...register('employment_type')}
            >
              <option value="">Select type</option>
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>

            <Select
              label="Work Model *"
              id="work_model"
              error={errors.work_model?.message}
              {...register('work_model')}
            >
              <option value="">Select model</option>
              {WORK_MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>

            <Select
              label="Experience Level *"
              id="experience_level"
              error={errors.experience_level?.message}
              {...register('experience_level')}
            >
              <option value="">Select level</option>
              {EXPERIENCE_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Location & Salary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="City"
              id="city"
              placeholder="e.g. San Francisco"
              {...register('city')}
            />
            <Input
              label="State"
              id="state"
              placeholder="e.g. California"
              {...register('state')}
            />
            <Input
              label="Country"
              id="country"
              placeholder="e.g. United States"
              {...register('country')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Minimum Salary"
              id="salary_min"
              type="number"
              placeholder="e.g. 80000"
              {...register('salary_min')}
            />
            <Input
              label="Maximum Salary"
              id="salary_max"
              type="number"
              placeholder="e.g. 120000"
              {...register('salary_max')}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Additional Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label htmlFor="requirements" className="block text-sm font-medium text-gray-700 mb-1">
              Requirements
            </label>
            <textarea
              id="requirements"
              rows={4}
              placeholder="List the key requirements and qualifications..."
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              {...register('requirements')}
            />
          </div>

          <div>
            <label htmlFor="benefits" className="block text-sm font-medium text-gray-700 mb-1">
              Benefits
            </label>
            <textarea
              id="benefits"
              rows={4}
              placeholder="Health insurance, remote work, stock options..."
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              {...register('benefits')}
            />
          </div>

          <Input
            label="Application Deadline"
            id="deadline"
            type="date"
            {...register('deadline')}
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" loading={loading}>
          {initialValues ? 'Update Job' : 'Create Job'}
        </Button>
      </div>
    </form>
  );
}

export { JobPostForm };
