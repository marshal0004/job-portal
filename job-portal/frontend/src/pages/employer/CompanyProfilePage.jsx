import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { getEmployerProfile, updateEmployerProfile, uploadLogo } from '../../api/employer';
import { toast } from 'sonner';
import { Upload, Building2 } from 'lucide-react';

const profileSchema = z.object({
  company_name: z.string().min(1, 'Company name is required'),
  industry: z.string().optional(),
  description: z.string().optional(),
  website: z.string().optional(),
  location: z.string().optional(),
  size: z.string().optional(),
  founded_year: z.string().optional(),
});

function CompanyProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    getEmployerProfile()
      .then((res) => {
        const data = res.data;
        setProfile(data);
        reset({
          company_name: data.company_name || '',
          industry: data.industry || '',
          description: data.description || '',
          website: data.website || '',
          location: data.location || '',
          size: data.size || '',
          founded_year: data.founded_year ? String(data.founded_year) : '',
        });
      })
      .catch(() => toast.error('Failed to load profile'))
      .finally(() => setLoading(false));
  }, [reset]);

  const onSubmit = async (data) => {
    try {
      setSaving(true);
      const processed = {
        ...data,
        founded_year: data.founded_year ? Number(data.founded_year) : undefined,
      };
      await updateEmployerProfile(processed);
      toast.success('Company profile updated');
      const res = await getEmployerProfile();
      setProfile(res.data);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      await uploadLogo(file);
      toast.success('Logo uploaded');
      const res = await getEmployerProfile();
      setProfile(res.data);
    } catch {
      toast.error('Failed to upload logo');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Company Profile</h1>
            <p className="text-gray-500 mt-1">Manage your company information</p>
          </div>

          {/* Logo Upload */}
          <Card>
            <CardContent className="flex items-center gap-4">
              {profile?.logo ? (
                <img src={profile.logo} alt="Logo" className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                <div className="h-16 w-16 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Building2 className="h-8 w-8 text-blue-600" />
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-gray-700">Company Logo</p>
                <p className="text-xs text-gray-400 mb-2">PNG, JPG up to 2MB</p>
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  <Button variant="outline" size="sm" as="span" loading={uploading}>
                    <Upload className="h-3 w-3 mr-1" /> Upload
                  </Button>
                </label>
              </div>
            </CardContent>
          </Card>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Company Name *"
                  id="company_name"
                  error={errors.company_name?.message}
                  {...register('company_name')}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Industry"
                    id="industry"
                    placeholder="e.g. Technology"
                    {...register('industry')}
                  />
                  <Input
                    label="Company Size"
                    id="size"
                    placeholder="e.g. 50-200"
                    {...register('size')}
                  />
                </div>
                <Input
                  label="Location"
                  id="location"
                  placeholder="San Francisco, CA"
                  {...register('location')}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Website"
                    id="website"
                    placeholder="https://company.com"
                    {...register('website')}
                  />
                  <Input
                    label="Founded Year"
                    id="founded_year"
                    placeholder="e.g. 2015"
                    {...register('founded_year')}
                  />
                </div>
                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                    Company Description
                  </label>
                  <textarea
                    id="description"
                    rows={4}
                    placeholder="Tell candidates about your company..."
                    className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    {...register('description')}
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" loading={saving}>Save Profile</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export { CompanyProfilePage };
