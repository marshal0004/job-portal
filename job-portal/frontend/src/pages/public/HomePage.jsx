import { Link } from 'react-router-dom';
import { Search, Briefcase, Users, TrendingUp, ArrowRight } from 'lucide-react';

export default function HomePage() {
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
              onKeyDown={(e) => { if (e.key === 'Enter') window.location.href = `/jobs?q=${e.target.value}`; }}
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

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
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
