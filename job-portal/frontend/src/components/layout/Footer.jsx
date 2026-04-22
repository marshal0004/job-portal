import { Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-gray-950 text-gray-400">
      {/* Main footer */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-extrabold text-white tracking-tight">
                Job<span className="text-indigo-400">Portal</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed mb-5 max-w-xs">
              Connecting talent with opportunity. Find your dream job or hire the best candidates with our AI-powered platform.
            </p>
            <div className="flex gap-3">
              {['X', 'Li', 'Gh', 'Yt'].map((social) => (
                <a key={social} href="#" className="w-9 h-9 bg-gray-800 hover:bg-indigo-600 rounded-lg flex items-center justify-center text-xs font-bold text-gray-400 hover:text-white transition-colors">
                  {social}
                </a>
              ))}
            </div>
          </div>

          {/* For Job Seekers */}
          <div>
            <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">For Job Seekers</h4>
            <div className="space-y-2.5 text-sm">
              <Link to="/jobs" className="block hover:text-indigo-400 transition-colors">Browse Jobs</Link>
              <Link to="/companies" className="block hover:text-indigo-400 transition-colors">Companies</Link>
              <Link to="/register" className="block hover:text-indigo-400 transition-colors">Create Account</Link>
              <Link to="/seeker/alerts" className="block hover:text-indigo-400 transition-colors">Job Alerts</Link>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Career Advice</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Salary Guide</a>
            </div>
          </div>

          {/* For Employers */}
          <div>
            <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">For Employers</h4>
            <div className="space-y-2.5 text-sm">
              <Link to="/register" className="block hover:text-indigo-400 transition-colors">Post a Job</Link>
              <Link to="/employer/dashboard" className="block hover:text-indigo-400 transition-colors">Employer Dashboard</Link>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Pricing Plans</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Talent Search</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Recruiting Solutions</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">API Access</a>
            </div>
          </div>

          {/* Resources & Legal */}
          <div>
            <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Resources</h4>
            <div className="space-y-2.5 text-sm">
              <a href="#" className="block hover:text-indigo-400 transition-colors">Help Center</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Blog</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Privacy Policy</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Terms of Service</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Cookie Policy</a>
              <a href="#" className="block hover:text-indigo-400 transition-colors">Accessibility</a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-gray-500">
            &copy; {new Date().getFullYear()} JobPortal. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <a href="#" className="hover:text-indigo-400 transition-colors">Privacy</a>
            <span>&middot;</span>
            <a href="#" className="hover:text-indigo-400 transition-colors">Terms</a>
            <span>&middot;</span>
            <a href="#" className="hover:text-indigo-400 transition-colors">Sitemap</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
