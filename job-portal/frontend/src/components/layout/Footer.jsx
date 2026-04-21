import { Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-400 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <Link to="/" className="flex items-center gap-2 mb-4">
              <Briefcase className="w-6 h-6 text-blue-400" />
              <span className="text-white font-bold text-lg">JobPortal</span>
            </Link>
            <p className="text-sm leading-relaxed">
              Connecting talent with opportunity. Find your dream job or hire the best candidates.
            </p>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">For Job Seekers</h4>
            <div className="space-y-2 text-sm">
              <Link to="/jobs" className="block hover:text-white transition-colors">Browse Jobs</Link>
              <Link to="/companies" className="block hover:text-white transition-colors">Companies</Link>
              <Link to="/register" className="block hover:text-white transition-colors">Create Account</Link>
            </div>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">For Employers</h4>
            <div className="space-y-2 text-sm">
              <Link to="/register" className="block hover:text-white transition-colors">Post a Job</Link>
              <Link to="/employer/dashboard" className="block hover:text-white transition-colors">Employer Dashboard</Link>
            </div>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">Legal</h4>
            <div className="space-y-2 text-sm">
              <a href="#" className="block hover:text-white transition-colors">Privacy Policy</a>
              <a href="#" className="block hover:text-white transition-colors">Terms of Service</a>
              <a href="#" className="block hover:text-white transition-colors">Cookie Policy</a>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-8 pt-6 text-center text-sm">
          <p>&copy; {new Date().getFullYear()} JobPortal. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
