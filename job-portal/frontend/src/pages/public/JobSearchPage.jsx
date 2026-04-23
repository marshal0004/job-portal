import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import JobCard from '../../components/jobs/JobCard';
import AutocompleteSearch from '../../components/jobs/AutocompleteSearch';
import Pagination from '../../components/ui/Pagination';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Search, SlidersHorizontal, X, MapPin, Briefcase, DollarSign, Clock } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_MODELS, DATE_POSTED_OPTIONS } from '../../utils/constants';

const DATE_POSTED_FILTERS = [
  { value: '', label: 'Any time' },
  { value: '24h', label: 'Last 24h' },
  { value: 'week', label: 'Last week' },
  { value: 'month', label: 'Last month' },
];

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
  const datePosted = searchParams.get('date_posted') || '';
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

  const removeFilter = (key) => {
    updateParam(key, '');
  };

  const activeFilters = [
    { key: 'q', label: q, icon: Search },
    { key: 'location', label: location, icon: MapPin },
    { key: 'employment_type', label: EMPLOYMENT_TYPES.find(t => t.value === employmentType)?.label, icon: Briefcase },
    { key: 'work_model', label: WORK_MODELS.find(w => w.value === workModel)?.label, icon: MapPin },
    { key: 'experience_level', label: EXPERIENCE_LEVELS.find(e => e.value === experienceLevel)?.label, icon: Briefcase },
    { key: 'salary_min', label: salaryMin ? `Min: $${Number(salaryMin).toLocaleString()}` : '', icon: DollarSign },
    { key: 'salary_max', label: salaryMax ? `Max: $${Number(salaryMax).toLocaleString()}` : '', icon: DollarSign },
    { key: 'date_posted', label: DATE_POSTED_FILTERS.find(d => d.value === datePosted)?.label, icon: Clock },
  ].filter(f => f.label);

  useEffect(() => {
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
        if (datePosted) params.date_posted = datePosted;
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
    searchJobs();
  }, [debouncedQ, debouncedLocation, employmentType, workModel, experienceLevel, salaryMin, salaryMax, datePosted, sort, page]);

  const handleSearch = (searchQuery, searchLocation) => {
    const params = new URLSearchParams(searchParams);
    if (searchQuery) params.set('q', searchQuery);
    else params.delete('q');
    if (searchLocation) params.set('location', searchLocation);
    else params.delete('location');
    params.delete('page');
    setSearchParams(params);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Autocomplete Search Bar */}
      <div className="mb-6">
        <AutocompleteSearch
          onSearch={handleSearch}
          initialQuery={q}
          initialLocation={location}
        />
        <div className="flex items-center justify-between mt-3">
          <button onClick={() => setFiltersOpen(!filtersOpen)} className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-700 transition-colors">
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFilters.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-indigo-100 text-indigo-700 text-xs rounded-full font-semibold">
                {activeFilters.length}
              </span>
            )}
          </button>
          {activeFilters.length > 0 && (
            <button onClick={() => setSearchParams({})} className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Active Filters Display */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {activeFilters.map((filter) => (
            <span
              key={filter.key}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium"
            >
              <filter.icon className="w-3.5 h-3.5" />
              {filter.label}
              <button
                onClick={() => removeFilter(filter.key)}
                className="ml-0.5 hover:text-indigo-900 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-6">
        {/* Filters Sidebar */}
        <aside className={`${filtersOpen ? 'block' : 'hidden'} lg:block w-64 shrink-0`}>
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5 sticky top-20">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-gray-900">Filters</h3>
              <button onClick={() => setSearchParams({})} className="text-sm text-indigo-600 hover:text-indigo-700">Clear all</button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
              <select value={employmentType} onChange={(e) => updateParam('employment_type', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none">
                <option value="">All Types</option>
                {EMPLOYMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Work Model</label>
              <select value={workModel} onChange={(e) => updateParam('work_model', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none">
                <option value="">All Models</option>
                {WORK_MODELS.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Experience Level</label>
              <select value={experienceLevel} onChange={(e) => updateParam('experience_level', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none">
                <option value="">All Levels</option>
                {EXPERIENCE_LEVELS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date Posted</label>
              <select value={datePosted} onChange={(e) => updateParam('date_posted', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none">
                {DATE_POSTED_FILTERS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Salary Range</label>
              <div className="space-y-2">
                <input type="number" value={salaryMin} onChange={(e) => updateParam('salary_min', e.target.value)}
                  placeholder="Min (e.g. 50000)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" />
                <input type="number" value={salaryMax} onChange={(e) => updateParam('salary_max', e.target.value)}
                  placeholder="Max (e.g. 150000)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" />
              </div>
              {/* Salary Range Visual */}
              <div className="mt-2 px-1">
                <input
                  type="range"
                  min="0"
                  max="300000"
                  step="10000"
                  value={salaryMax || 300000}
                  onChange={(e) => updateParam('salary_max', e.target.value)}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>$0</span>
                  <span>$300K+</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sort By</label>
              <select value={sort} onChange={(e) => updateParam('sort', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none">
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
              {loading ? 'Searching...' : (
                <>
                  <span className="font-semibold text-gray-900">{total.toLocaleString()}</span> job{total !== 1 ? 's' : ''} found
                  {q && <span> for "<span className="text-indigo-600">{q}</span>"</span>}
                </>
              )}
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
