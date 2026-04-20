import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import JobCard from '../../components/jobs/JobCard';
import Pagination from '../../components/ui/Pagination';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_MODELS } from '../../utils/constants';

export default function JobSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(false);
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

  const debouncedQ = useDebounce(q, 300);
  const debouncedLocation = useDebounce(location, 300);

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  const searchJobs = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20, sort };
      if (debouncedQ) params.q = debouncedQ;
      if (debouncedLocation) params.location = debouncedLocation;
      if (employmentType) params.employment_type = employmentType;
      if (workModel) params.work_model = workModel;
      if (experienceLevel) params.experience_level = experienceLevel;
      if (salaryMin) params.salary_min = salaryMin;
      if (salaryMax) params.salary_max = salaryMax;
      const res = await jobsAPI.search(params);
      setJobs(res.data.items || []);
      setTotal(res.data.total || 0);
      setPages(res.data.pages || 0);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useState(() => { searchJobs(); });
  import('react').then(({ useEffect }) => {
    useEffect(() => { searchJobs(); }, [debouncedQ, debouncedLocation, employmentType, workModel, experienceLevel, salaryMin, salaryMax, sort, page]);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Search Bar */}
      <div className="flex gap-3 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text" value={q} onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Job title, keyword, or company"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <div className="w-64 relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text" value={location} onChange={(e) => updateParam('location', e.target.value)}
            placeholder="City or Remote"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <button onClick={() => setFiltersOpen(!filtersOpen)} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5" />
          <span className="hidden sm:inline">Filters</span>
        </button>
      </div>

      <div className="flex gap-6">
        {/* Filters Sidebar */}
        <aside className={`${filtersOpen ? 'block' : 'hidden'} lg:block w-64 shrink-0`}>
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5 sticky top-20">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-gray-900">Filters</h3>
              <button onClick={() => setSearchParams({})} className="text-sm text-blue-600 hover:text-blue-700">Clear all</button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
              <select value={employmentType} onChange={(e) => updateParam('employment_type', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">All Types</option>
                {EMPLOYMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Work Model</label>
              <select value={workModel} onChange={(e) => updateParam('work_model', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">All Models</option>
                {WORK_MODELS.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Experience Level</label>
              <select value={experienceLevel} onChange={(e) => updateParam('experience_level', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">All Levels</option>
                {EXPERIENCE_LEVELS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Min Salary</label>
              <input type="number" value={salaryMin} onChange={(e) => updateParam('salary_min', e.target.value)}
                placeholder="e.g. 50000"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Salary</label>
              <input type="number" value={salaryMax} onChange={(e) => updateParam('salary_max', e.target.value)}
                placeholder="e.g. 150000"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sort By</label>
              <select value={sort} onChange={(e) => updateParam('sort', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="newest">Newest</option>
                <option value="relevant">Most Relevant</option>
                <option value="salary_desc">Salary: High to Low</option>
                <option value="salary_asc">Salary: Low to High</option>
              </select>
            </div>
          </div>
        </aside>

        {/* Results */}
        <main className="flex-1">
          <div className="mb-4 flex justify-between items-center">
            <p className="text-sm text-gray-500">
              {total.toLocaleString()} job{total !== 1 ? 's' : ''} found
            </p>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : jobs.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No jobs found"
              description="Try adjusting your search or filter criteria"
            />
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => (
                <Link key={job.id} to={`/jobs/${job.id}`}>
                  <JobCard job={job} />
                </Link>
              ))}
            </div>
          )}

          <Pagination page={page} pages={pages} onPageChange={(p) => updateParam('page', p.toString())} />
        </main>
      </div>
    </div>
  );
}
