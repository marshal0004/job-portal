import { useState, useEffect } from 'react';
import { meAPI } from '../../api/me';
import { toast } from 'sonner';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { Upload, X, User, MapPin, Link as LinkIcon } from 'lucide-react';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ full_name: '', headline: '', bio: '', location: '', github_url: '', linkedin_url: '', portfolio_url: '', skills: '' });

  useEffect(() => {
    meAPI.getMe().then(res => {
      const p = res.data.profile;
      setProfile(p);
      if (p) setForm({
        full_name: p.full_name || '',
        headline: p.headline || '',
        bio: p.bio || '',
        location: p.location || '',
        github_url: p.github_url || '',
        linkedin_url: p.linkedin_url || '',
        portfolio_url: p.portfolio_url || '',
        skills: p.skills || '',
      });
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await meAPI.updateProfile(form);
      toast.success('Profile updated!');
    } catch (err) { toast.error('Failed to update profile'); }
    finally { setSaving(false); }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await meAPI.uploadResume(file);
      toast.success('Resume uploaded!');
    } catch (err) { toast.error(err.response?.data?.detail || 'Upload failed'); }
  };

  if (loading) return <LoadingSpinner />;

  const completeness = profile?.profile_complete_pct || 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Profile</h1>

      {/* Completeness */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">Profile Completeness</span>
          <span className="text-sm font-bold text-blue-600">{completeness}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5">
          <div className="bg-blue-600 h-2.5 rounded-full transition-all" style={{ width: `${completeness}%` }} />
        </div>
      </div>

      {/* Resume Upload */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Resume</h2>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg cursor-pointer hover:bg-blue-100">
            <Upload className="w-4 h-4" /> Upload Resume
            <input type="file" accept=".pdf,.docx" onChange={handleResumeUpload} className="hidden" />
          </label>
          {profile?.resume_url && (
            <span className="text-sm text-green-600 flex items-center gap-1">Resume uploaded ✓
              <button onClick={() => meAPI.deleteResume().then(() => toast.success('Resume deleted'))} className="text-red-500 hover:text-red-700"><X className="w-4 h-4" /></button>
            </span>
          )}
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input type="text" value={form.full_name} onChange={(e) => setForm({...form, full_name: e.target.value})}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
            <input type="text" value={form.location} onChange={(e) => setForm({...form, location: e.target.value})}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="City, State" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Headline</label>
          <input type="text" value={form.headline} onChange={(e) => setForm({...form, headline: e.target.value})}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Senior Software Engineer" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
          <textarea value={form.bio} onChange={(e) => setForm({...form, bio: e.target.value})} rows={4}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Tell employers about yourself..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Skills (comma-separated)</label>
          <input type="text" value={form.skills} onChange={(e) => setForm({...form, skills: e.target.value})}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Python, React, SQL" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">GitHub</label>
            <input type="url" value={form.github_url} onChange={(e) => setForm({...form, github_url: e.target.value})}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="https://github.com/..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn</label>
            <input type="url" value={form.linkedin_url} onChange={(e) => setForm({...form, linkedin_url: e.target.value})}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="https://linkedin.com/in/..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Portfolio</label>
            <input type="url" value={form.portfolio_url} onChange={(e) => setForm({...form, portfolio_url: e.target.value})}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="https://..." />
          </div>
        </div>
        <button type="submit" disabled={saving}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
