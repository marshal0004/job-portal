import { useState, useEffect } from 'react';
import { Link, useSearchParams, useParams } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import { meAPI } from '../../api/me';
import JobCard from '../../components/jobs/JobCard';
import Pagination from '../../components/ui/Pagination';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import useAuthStore from '../../store/authStore';
import { Search, SlidersHorizontal, Bookmark, BookmarkCheck, MapPin, DollarSign, Briefcase, Clock, Building2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import useDebounce from '../../hooks/useDebounce';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_MODELS } from '../../utils/constants';
import { formatSalary, formatLocation, formatRelativeDate, formatDate } from '../../utils/formatters';

export { default as JobSearchPage } from './JobSearchPage';

// ---- Job Search Page ----
export function JobSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const location = searchParams.get('location') || '';
  const employmentType = searchParams.get('employment_type') || '';
  const workModel = searchParams.get('work_model') || '';
  const experienceLevel = searchParams.get('experience_level') || '';
  const salaryMin = searchParams.get('salary_min') || '';
  const salaryMax = searchParams.get('salary_max') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = parseInt(searchParams.get('page') || '1');

  const debouncedQ = useDebounce(q, 400);

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  useEffect(() => {
    const searchJobs = async () => {
      setLoading(true);
      try {
        const params = { page, page_size: 20, sort };
        if (q) params.q = q;
        if (location) params.location = location;
        if (employmentType) params.employment_type = employmentType;
        if (workModel) params.work_model = workModel;
        if (experienceLevel) params.experience_level = experienceLevel;
        if (salaryMin) params.salary_min = salaryMin;
        if (salaryMax) params.salary_max = salaryMax;
        const res = await jobsAPI.search(params);
        setJobs(res.data.items || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || 0);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    searchJobs();
  }, [debouncedQ, location, employmentType, workModel, experienceLevel, salaryMin, salaryMax, sort, page]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex gap-3 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input type="text" value={q} onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Job title, keyword, or company"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
        </div>
        <div className="w-64 relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input type="text" value={location} onChange={(e) => updateParam('location', e.target.value)}
            placeholder="City or Remote"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
        </div>
        <button onClick={() => setFiltersOpen(!filtersOpen)} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5" /><span className="hidden sm:inline">Filters</span>
        </button>
      </div>

      <div className="flex gap-6">
        <aside className={`${filtersOpen ? 'block' : 'hidden'} lg:block w-64 shrink-0`}>
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 sticky top-20">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-gray-900">Filters</h3>
              <button onClick={() => setSearchParams({})} className="text-sm text-blue-600">Clear all</button>
            </div>
            {[
              { label: 'Employment Type', key: 'employment_type', options: EMPLOYMENT_TYPES, value: employmentType },
              { label: 'Work Model', key: 'work_model', options: WORK_MODELS, value: workModel },
              { label: 'Experience Level', key: 'experience_level', options: EXPERIENCE_LEVELS, value: experienceLevel },
            ].map(f => (
              <div key={f.key}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
                <select value={f.value} onChange={(e) => updateParam(f.key, e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                  <option value="">All</option>
                  {f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            ))}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Min Salary</label>
              <input type="number" value={salaryMin} onChange={(e) => updateParam('salary_min', e.target.value)}
                placeholder="50000" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Salary</label>
              <input type="number" value={salaryMax} onChange={(e) => updateParam('salary_max', e.target.value)}
                placeholder="150000" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sort By</label>
              <select value={sort} onChange={(e) => updateParam('sort', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="newest">Newest</option>
                <option value="salary_desc">Salary: High to Low</option>
                <option value="salary_asc">Salary: Low to High</option>
              </select>
            </div>
          </div>
        </aside>

        <main className="flex-1">
          <p className="mb-4 text-sm text-gray-500">{total.toLocaleString()} job{total !== 1 ? 's' : ''} found</p>
          {loading ? <LoadingSpinner /> : jobs.length === 0 ? (
            <EmptyState icon={Search} title="No jobs found" description="Try adjusting your search or filters" />
          ) : (
            <div className="space-y-3">
              {jobs.map(job => <Link key={job.id} to={`/jobs/${job.id}`}><JobCard job={job} /></Link>)}
            </div>
          )}
          <Pagination page={page} pages={pages} onPageChange={(p) => updateParam('page', p.toString())} />
        </main>
      </div>
    </div>
  );
}

// ---- Job Detail Page ----
export function JobDetailPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { isAuthenticated, userRole } = useAuthStore();

  useEffect(() => {
    jobsAPI.getJob(id).then(res => {
      setJob(res.data);
      setHasApplied(res.data.has_applied);
      setIsSaved(res.data.is_saved);
    }).catch(console.error).finally(() => setLoading(false));
  }, [id]);

  const handleApply = async () => {
    if (!isAuthenticated) { window.location.href = '/login'; return; }
    setApplying(true);
    try {
      await jobsAPI.apply(id);
      setHasApplied(true);
      toast.success('Application submitted!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to apply');
    } finally { setApplying(false); }
  };

  const handleSave = async () => {
    if (!isAuthenticated) { window.location.href = '/login'; return; }
    try {
      const res = await jobsAPI.toggleSave(id);
      setIsSaved(res.data.is_saved);
      toast.success(res.data.message);
    } catch (err) { toast.error('Failed to save job'); }
  };

  if (loading) return <LoadingSpinner />;
  if (!job) return <EmptyState icon={Search} title="Job not found" />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <main className="flex-1">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{job.title}</h1>
          <div className="flex flex-wrap gap-3 text-sm text-gray-500 mb-6">
            <span className="flex items-center gap-1"><Building2 className="w-4 h-4" />{job.company_name}</span>
            <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{formatLocation(job)}</span>
            {(job.salary_min || job.salary_max) && (
              <span className="flex items-center gap-1"><DollarSign className="w-4 h-4" />{formatSalary(job.salary_min, job.salary_max, job.salary_currency)}</span>
            )}
            <span className="flex items-center gap-1"><Briefcase className="w-4 h-4" />{EMPLOYMENT_TYPES.find(t => t.value === job.employment_type)?.label}</span>
            {job.published_at && <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{formatRelativeDate(job.published_at)}</span>}
          </div>

          <div className="prose max-w-none mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Job Description</h2>
            <div className="text-gray-700 whitespace-pre-wrap">{job.description}</div>
          </div>

          {job.required_skills && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-gray-900 mb-3">Required Skills</h2>
              <div className="flex flex-wrap gap-2">
                {JSON.parse(job.required_skills || '[]').map(skill => (
                  <span key={skill} className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm">{skill}</span>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-8 sticky bottom-4 bg-white py-4 border-t">
            {isAuthenticated && userRole === 'JOB_SEEKER' && (
              hasApplied ? (
                <button disabled className="px-6 py-3 bg-green-100 text-green-700 rounded-lg font-medium">
                  Applied ✓
                </button>
              ) : (
                <button onClick={handleApply} disabled={applying}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50">
                  {applying ? 'Applying...' : 'Apply Now'}
                </button>
              )
            )}
            {!isAuthenticated && (
              <Link to="/login" className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700">Login to Apply</Link>
            )}
            {isAuthenticated && (
              <button onClick={handleSave}
                className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2">
                {isSaved ? <BookmarkCheck className="w-5 h-5 text-blue-600" /> : <Bookmark className="w-5 h-5" />}
                {isSaved ? 'Saved' : 'Save'}
              </button>
            )}
          </div>
        </main>

        <aside className="w-80 shrink-0 hidden lg:block">
          <div className="bg-white border border-gray-200 rounded-xl p-6 sticky top-20">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Building2 className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{job.company_name}</h3>
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Location</span><span className="font-medium">{formatLocation(job)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Type</span><span className="font-medium">{EMPLOYMENT_TYPES.find(t => t.value === job.employment_type)?.label}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Experience</span><span className="font-medium">{EXPERIENCE_LEVELS.find(e => e.value === job.experience_level)?.label || 'N/A'}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Salary</span><span className="font-medium">{formatSalary(job.salary_min, job.salary_max, job.salary_currency)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Posted</span><span className="font-medium">{job.published_at ? formatRelativeDate(job.published_at) : 'N/A'}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Views</span><span className="font-medium">{job.views_count}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Applicants</span><span className="font-medium">{job.apply_count}</span></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
