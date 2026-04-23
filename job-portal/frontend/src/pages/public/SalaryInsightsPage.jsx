import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { salaryAPI } from '../../api/salary';
import useDebounce from '../../hooks/useDebounce';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import {
  DollarSign, TrendingUp, MapPin, Briefcase, BarChart3, ArrowRight,
  Search, ChevronDown, ChevronUp, RefreshCw, Minus, ArrowLeftRight,
} from 'lucide-react';

const EXPERIENCE_LEVELS = [
  { value: '', label: 'All Levels' },
  { value: 'entry', label: 'Entry Level (0-2 yrs)' },
  { value: 'mid', label: 'Mid Level (3-5 yrs)' },
  { value: 'senior', label: 'Senior Level (6-10 yrs)' },
  { value: 'lead', label: 'Lead / Principal (10+ yrs)' },
];

const EMPLOYMENT_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'FULL_TIME', label: 'Full Time' },
  { value: 'PART_TIME', label: 'Part Time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'FREELANCE', label: 'Freelance' },
];

const GRADIENT_PAIRS = [
  'from-indigo-500 to-blue-500',
  'from-purple-500 to-pink-500',
  'from-emerald-500 to-teal-500',
  'from-orange-500 to-amber-500',
  'from-cyan-500 to-sky-500',
  'from-rose-500 to-red-500',
];

/* ═══════════════════════════════════════════════════════════════════
   Salary Range Bar — visual bar with min/max/median/p25/p75 markers
   ═══════════════════════════════════════════════════════════════════ */

function SalaryRangeBar({ data, maxScale }) {
  if (!data || !maxScale) return null;

  const { min_salary, max_salary, median_salary, p25_salary, p75_salary } = data;
  const scale = maxScale || (max_salary * 1.15);

  const toPercent = (v) => (v ? Math.min((v / scale) * 100, 100) : 0);

  return (
    <div className="relative">
      {/* Main bar */}
      <div className="relative h-5 bg-gray-100 rounded-full overflow-hidden">
        {/* Range fill */}
        <div
          className="absolute top-0 h-full bg-gradient-to-r from-indigo-400 to-purple-500 rounded-full opacity-25"
          style={{
            left: `${toPercent(p25_salary || min_salary)}%`,
            width: `${toPercent(p75_salary || max_salary) - toPercent(p25_salary || min_salary)}%`,
          }}
        />
        {/* Core range */}
        <div
          className="absolute top-0 h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full"
          style={{
            left: `${toPercent(min_salary)}%`,
            width: `${toPercent(max_salary) - toPercent(min_salary)}%`,
          }}
        />

        {/* P25 marker */}
        {p25_salary && (
          <div
            className="absolute top-1/2 -translate-y-1/2 w-0.5 h-7 bg-white/80 rounded-full z-10"
            style={{ left: `${toPercent(p25_salary)}%` }}
            title={`P25: $${p25_salary.toLocaleString()}`}
          />
        )}

        {/* Median marker */}
        {median_salary && (
          <div
            className="absolute top-1/2 -translate-y-1/2 w-1.5 h-8 bg-white rounded-full shadow-md border border-gray-200 z-20"
            style={{ left: `${toPercent(median_salary)}%` }}
            title={`Median: $${median_salary.toLocaleString()}`}
          />
        )}

        {/* P75 marker */}
        {p75_salary && (
          <div
            className="absolute top-1/2 -translate-y-1/2 w-0.5 h-7 bg-white/80 rounded-full z-10"
            style={{ left: `${toPercent(p75_salary)}%` }}
            title={`P75: $${p75_salary.toLocaleString()}`}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Range
        </span>
        {p25_salary && (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-white border border-gray-300 rounded" /> P25: ${p25_salary.toLocaleString()}
          </span>
        )}
        {median_salary && (
          <span className="flex items-center gap-1.5 font-medium text-indigo-600">
            <span className="w-2.5 h-3.5 bg-white border-2 border-indigo-400 rounded-sm" /> Median: ${median_salary.toLocaleString()}
          </span>
        )}
        {p75_salary && (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-white border border-gray-300 rounded" /> P75: ${p75_salary.toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Stats Card — small stat display
   ═══════════════════════════════════════════════════════════════════ */

function StatCard({ icon: Icon, label, value, color = 'text-indigo-600', bg = 'bg-indigo-50' }) {
  return (
    <div className="flex items-center gap-3 bg-white/70 backdrop-blur-sm border border-gray-100 rounded-xl p-4">
      <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
        <p className="text-lg font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Salary Comparison Section
   ═══════════════════════════════════════════════════════════════════ */

function SalaryComparisonSection() {
  const [title1, setTitle1] = useState('Software Engineer');
  const [title2, setTitle2] = useState('Data Scientist');
  const [location, setLocation] = useState('');
  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleCompare = async (e) => {
    e.preventDefault();
    if (!title1.trim() || !title2.trim()) return;
    setComparing(true);
    setError('');
    try {
      const res = await salaryAPI.compare({
        title1: title1.trim(),
        title2: title2.trim(),
        location: location.trim() || undefined,
      });
      setResult(res.data);
    } catch {
      setError('Could not fetch comparison data. Please try again.');
    } finally {
      setComparing(false);
    }
  };

  return (
    <section className="py-12 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <ArrowLeftRight className="w-4 h-4" /> COMPARE SALARIES
          </span>
          <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-2">
            Side-by-Side Salary Comparison
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Compare salary ranges for two different job titles to make informed career decisions.
          </p>
        </div>

        {/* Comparison Form */}
        <form
          onSubmit={handleCompare}
          className="bg-gray-50/80 backdrop-blur-sm border border-gray-100 rounded-2xl p-6 mb-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Job Title 1</label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={title1}
                  onChange={(e) => setTitle1(e.target.value)}
                  placeholder="e.g. Software Engineer"
                  className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Job Title 2</label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={title2}
                  onChange={(e) => setTitle2(e.target.value)}
                  placeholder="e.g. Data Scientist"
                  className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Location (optional)</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. San Francisco"
                  className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-center">
            <button
              type="submit"
              disabled={comparing || !title1.trim() || !title2.trim()}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {comparing ? (
                <><RefreshCw className="w-4 h-4 animate-spin" /> Comparing...</>
              ) : (
                <><ArrowLeftRight className="w-4 h-4" /> Compare Salaries</>
              )}
            </button>
          </div>
        </form>

        {/* Error */}
        {error && (
          <div className="text-center py-4 text-red-500 text-sm">{error}</div>
        )}

        {/* Comparison Result */}
        {result && (result.title1_insights || result.title2_insights) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[result.title1_insights, result.title2_insights].map((insight, idx) => {
              const title = idx === 0 ? title1 : title2;
              const gradient = GRADIENT_PAIRS[idx % GRADIENT_PAIRS.length];
              if (!insight) return null;
              return (
                <div key={idx} className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4">
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                      <DollarSign className="w-4 h-4 text-white" />
                    </div>
                    <h3 className="font-bold text-gray-900">{title}</h3>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Min Salary</span>
                      <span className="font-semibold text-gray-900">${(insight.min_salary || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Max Salary</span>
                      <span className="font-semibold text-gray-900">${(insight.max_salary || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Median</span>
                      <span className="font-semibold text-indigo-600">${(insight.median_salary || 0).toLocaleString()}</span>
                    </div>
                    {insight.p25_salary && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">25th Percentile</span>
                        <span className="font-medium text-gray-700">${insight.p25_salary.toLocaleString()}</span>
                      </div>
                    )}
                    {insight.p75_salary && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">75th Percentile</span>
                        <span className="font-medium text-gray-700">${insight.p75_salary.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-gray-500">Data Points</span>
                      <span className="font-medium text-gray-700">{insight.count || '—'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════════ */

export default function SalaryInsightsPage() {
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const debouncedTitle = useDebounce(jobTitle, 400);
  const debouncedLocation = useDebounce(location, 400);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (debouncedTitle) params.title = debouncedTitle;
      if (debouncedLocation) params.location = debouncedLocation;
      if (experienceLevel) params.experience_level = experienceLevel;
      if (employmentType) params.employment_type = employmentType;

      const res = await salaryAPI.getInsights(params);
      setInsights(res.data);
    } catch {
      setError('Failed to load salary data. Please try again.');
      setInsights(null);
    } finally {
      setLoading(false);
    }
  }, [debouncedTitle, debouncedLocation, experienceLevel, employmentType]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  // Compute max scale for salary bars
  const maxScale = insights?.max_salary
    ? Math.ceil(insights.max_salary * 1.15 / 10000) * 10000
    : 200000;

  const byExperience = insights?.by_experience || [];
  const byLocation = insights?.by_location || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Header */}
      <section className="relative bg-gradient-to-br from-indigo-600 via-blue-700 to-purple-800 text-white overflow-hidden">
        <div className="absolute inset-0 animate-pulse" style={{
          background: 'linear-gradient(135deg, rgba(79,70,229,0.6) 0%, rgba(37,99,235,0.4) 25%, rgba(147,51,234,0.5) 50%, rgba(37,99,235,0.4) 75%, rgba(79,70,229,0.6) 100%)',
          backgroundSize: '400% 400%',
          animation: 'gradientShift 8s ease infinite',
        }} />
        <style>{`
          @keyframes gradientShift {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
        `}</style>

        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-sm font-medium mb-4">
              <DollarSign className="w-4 h-4 text-yellow-300" />
              Salary Insights
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold mb-3 tracking-tight">
              Know Your Worth
            </h1>
            <p className="text-blue-100 text-lg max-w-2xl mx-auto">
              Explore real salary data across roles, locations, and experience levels. Make informed career decisions.
            </p>
          </div>

          {/* Search / Filter Section */}
          <div className="max-w-4xl mx-auto">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl p-3 shadow-2xl shadow-indigo-900/30">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Job Title */}
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Job title..."
                    className="w-full rounded-xl border-0 bg-gray-50 pl-10 pr-3 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
                  />
                </div>

                {/* Location */}
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Location..."
                    className="w-full rounded-xl border-0 bg-gray-50 pl-10 pr-3 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
                  />
                </div>

                {/* Experience Level */}
                <div className="relative">
                  <TrendingUp className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full rounded-xl border-0 bg-gray-50 pl-10 pr-3 py-3 text-sm text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all appearance-none"
                  >
                    {EXPERIENCE_LEVELS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>

                {/* Employment Type */}
                <div className="relative">
                  <BarChart3 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="w-full rounded-xl border-0 bg-gray-50 pl-10 pr-3 py-3 text-sm text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all appearance-none"
                  >
                    {EMPLOYMENT_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0 z-10">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 30L48 28C96 26 192 22 288 24C384 26 480 34 576 36C672 38 768 34 864 30C960 26 1056 22 1152 24C1248 26 1344 34 1392 38L1440 42V60H0V30Z" fill="#f9fafb" />
          </svg>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <PageLoader />
        ) : error ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <RefreshCw className="w-8 h-8 text-red-400" />
            </div>
            <p className="text-gray-600 mb-4">{error}</p>
            <button
              onClick={fetchInsights}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Try Again
            </button>
          </div>
        ) : !insights ? (
          <EmptyState
            icon={DollarSign}
            title="No salary data available"
            description="Try adjusting your search filters to find salary insights."
          />
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
              <StatCard
                icon={DollarSign}
                label="Min Salary"
                value={insights.min_salary ? `$${insights.min_salary.toLocaleString()}` : '—'}
                color="text-emerald-600"
                bg="bg-emerald-50"
              />
              <StatCard
                icon={TrendingUp}
                label="Median Salary"
                value={insights.median_salary ? `$${insights.median_salary.toLocaleString()}` : '—'}
                color="text-indigo-600"
                bg="bg-indigo-50"
              />
              <StatCard
                icon={BarChart3}
                label="Max Salary"
                value={insights.max_salary ? `$${insights.max_salary.toLocaleString()}` : '—'}
                color="text-purple-600"
                bg="bg-purple-50"
              />
              <StatCard
                icon={Briefcase}
                label="Data Points"
                value={insights.count || insights.total_count || '—'}
                color="text-blue-600"
                bg="bg-blue-50"
              />
            </div>

            {/* Salary Range Bar */}
            <div className="bg-white/70 backdrop-blur-sm border border-gray-100 rounded-2xl p-6 md:p-8 mb-10">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">Salary Range Overview</h2>
              </div>

              {insights.min_salary || insights.max_salary ? (
                <SalaryRangeBar data={insights} maxScale={maxScale} />
              ) : (
                <p className="text-gray-500 text-center py-8">No salary range data for the selected filters.</p>
              )}
            </div>

            {/* Breakdown Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
              {/* By Experience Level */}
              <div className="bg-white/70 backdrop-blur-sm border border-gray-100 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-gray-900">By Experience Level</h3>
                </div>
                {byExperience.length === 0 ? (
                  <div className="px-6 py-10 text-center text-gray-400 text-sm">No breakdown data available</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 bg-gray-50/50">
                          <th className="px-6 py-3 font-medium">Level</th>
                          <th className="px-6 py-3 font-medium">Avg Min</th>
                          <th className="px-6 py-3 font-medium">Avg Max</th>
                          <th className="px-6 py-3 font-medium text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {byExperience.map((row, i) => (
                          <tr key={i} className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors">
                            <td className="px-6 py-3 font-medium text-gray-900">{row.experience_level || row.level || '—'}</td>
                            <td className="px-6 py-3 text-emerald-600 font-medium">
                              {row.avg_min_salary || row.min_salary ? `$${(row.avg_min_salary || row.min_salary).toLocaleString()}` : '—'}
                            </td>
                            <td className="px-6 py-3 text-purple-600 font-medium">
                              {row.avg_max_salary || row.max_salary ? `$${(row.avg_max_salary || row.max_salary).toLocaleString()}` : '—'}
                            </td>
                            <td className="px-6 py-3 text-right text-gray-500">{row.count || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* By Location */}
              <div className="bg-white/70 backdrop-blur-sm border border-gray-100 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-gray-900">By Location</h3>
                </div>
                {byLocation.length === 0 ? (
                  <div className="px-6 py-10 text-center text-gray-400 text-sm">No breakdown data available</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 bg-gray-50/50">
                          <th className="px-6 py-3 font-medium">Location</th>
                          <th className="px-6 py-3 font-medium">Avg Min</th>
                          <th className="px-6 py-3 font-medium">Avg Max</th>
                          <th className="px-6 py-3 font-medium text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {byLocation.map((row, i) => (
                          <tr key={i} className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors">
                            <td className="px-6 py-3 font-medium text-gray-900">{row.location || row.city || '—'}</td>
                            <td className="px-6 py-3 text-emerald-600 font-medium">
                              {row.avg_min_salary || row.min_salary ? `$${(row.avg_min_salary || row.min_salary).toLocaleString()}` : '—'}
                            </td>
                            <td className="px-6 py-3 text-purple-600 font-medium">
                              {row.avg_max_salary || row.max_salary ? `$${(row.avg_max_salary || row.max_salary).toLocaleString()}` : '—'}
                            </td>
                            <td className="px-6 py-3 text-right text-gray-500">{row.count || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* CTA to browse jobs */}
            <div className="text-center">
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200"
              >
                <Search className="w-4 h-4" /> Browse Jobs with Salary Data
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Salary Comparison Section */}
      <SalaryComparisonSection />
    </div>
  );
}
