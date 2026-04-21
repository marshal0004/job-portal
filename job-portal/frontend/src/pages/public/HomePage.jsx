import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { Search, Briefcase, Users, TrendingUp, ArrowRight, MapPin, DollarSign, Clock } from 'lucide-react';
import { formatSalary, formatLocation, formatRelativeDate, formatEmploymentType } from '../../utils/formatters';

export default function HomePage() {
  const [featuredJobs, setFeaturedJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    jobsAPI.search({ page: 1, page_size: 6, sort: 'newest' })
      .then(res => setFeaturedJobs(res.data.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Find Your Dream Job</h1>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Discover opportunities that match your skills and ambitions. Connect with top employers worldwide.
          </p>
          <div className="max-w-2xl mx-auto flex gap-3">
            <input
              type="text"
              placeholder="Job title, keyword, or company"
              className="flex-1 px-5 py-4 rounded-xl text-gray-900 outline-none focus:ring-2 focus:ring-blue-300"
              onKeyDown={(e) => { if (e.key === 'Enter' && e.target.value) window.location.href = `/jobs?q=${e.target.value}`; }}
            />
            <Link to="/jobs" className="px-6 py-4 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 flex items-center gap-2">
              <Search className="w-5 h-5" /> Search
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: Briefcase, num: '10,000+', label: 'Active Jobs', color: 'text-blue-600 bg-blue-100' },
            { icon: Users, num: '5,000+', label: 'Companies', color: 'text-green-600 bg-green-100' },
            { icon: TrendingUp, num: '50,000+', label: 'Job Seekers', color: 'text-purple-600 bg-purple-100' },
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-xl shadow-lg p-6 flex items-center gap-4">
              <div className={`p-3 rounded-xl ${stat.color}`}>
                <stat.icon className="w-7 h-7" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stat.num}</p>
                <p className="text-gray-500">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Jobs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Featured Jobs</h2>
          <Link to="/jobs" className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
            View all jobs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loading ? (
          <LoadingSpinner />
        ) : featuredJobs.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No jobs available right now.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredJobs.map(job => (
              <Link key={job.id} to={`/jobs/${job.id}`} className="block">
                <div className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-blue-200 transition-all">
                  <h3 className="font-semibold text-gray-900 mb-1 hover:text-blue-600">{job.title}</h3>
                  <p className="text-blue-600 text-sm font-medium">{job.company_name || 'Company'}</p>
                  <div className="flex flex-wrap gap-2 mt-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{formatLocation(job)}</span>
                    {(job.salary_min || job.salary_max) && (
                      <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />{formatSalary(job.salary_min, job.salary_max)}</span>
                    )}
                    <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{formatEmploymentType(job.employment_type)}</span>
                    {job.published_at && (
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatRelativeDate(job.published_at)}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-3">Looking for a job?</h2>
            <p className="text-gray-600 mb-6">Browse thousands of opportunities and apply with one click.</p>
            <Link to="/register" className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700">
              Get Started <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-3">Hiring talent?</h2>
            <p className="text-gray-600 mb-6">Post jobs and find the best candidates for your team.</p>
            <Link to="/register" className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700">
              Post a Job <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
