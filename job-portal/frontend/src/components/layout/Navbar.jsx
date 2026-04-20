import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import useCurrentUser from '../../hooks/useCurrentUser';
import { Briefcase, Bell, User, LogOut, Menu, X, Search } from 'lucide-react';
import { useState, useEffect } from 'react';
import { meAPI } from '../../api/me';
import { authAPI } from '../../api/auth';

export default function Navbar() {
  const { isAuthenticated, logout, userRole } = useAuthStore();
  const { user } = useCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      meAPI.getUnreadCount().then(res => setUnreadCount(res.data.count)).catch(() => {});
    }
  }, [isAuthenticated]);

  const handleLogout = async () => {
    try { await authAPI.logout(); } catch {}
    logout();
    navigate('/');
  };

  const dashboardPath = userRole === 'EMPLOYER' ? '/employer/dashboard' : userRole === 'ADMIN' ? '/admin/dashboard' : '/seeker/dashboard';

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <Briefcase className="w-8 h-8 text-blue-600" />
              <span className="text-xl font-bold text-gray-900">JobPortal</span>
            </Link>
            <div className="hidden md:flex items-center gap-6">
              <Link to="/jobs" className="text-gray-600 hover:text-blue-600 flex items-center gap-1">
                <Search className="w-4 h-4" /> Find Jobs
              </Link>
              <Link to="/companies" className="text-gray-600 hover:text-blue-600">Companies</Link>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Link to="/seeker/saved" className="text-gray-600 hover:text-blue-600">Saved</Link>
                <Link to="/seeker/applications" className="text-gray-600 hover:text-blue-600">Applications</Link>
                <button onClick={() => navigate('/notifications')} className="relative p-2 text-gray-600 hover:text-blue-600">
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">{unreadCount}</span>
                  )}
                </button>
                <Link to={dashboardPath} className="flex items-center gap-2 text-gray-600 hover:text-blue-600">
                  <User className="w-5 h-5" />
                  {user?.email ? user.email.split('@')[0] : 'Dashboard'}
                </Link>
                <button onClick={handleLogout} className="p-2 text-gray-500 hover:text-red-600">
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-gray-600 hover:text-blue-600 font-medium">Log In</Link>
                <Link to="/register" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">Sign Up</Link>
              </>
            )}
          </div>

          <button onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden p-2">
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
          <Link to="/jobs" className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Find Jobs</Link>
          <Link to="/companies" className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Companies</Link>
          {isAuthenticated ? (
            <>
              <Link to={dashboardPath} className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Dashboard</Link>
              <Link to="/seeker/applications" className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Applications</Link>
              <Link to="/seeker/saved" className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Saved Jobs</Link>
              <button onClick={handleLogout} className="block text-red-600 hover:text-red-700">Log Out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="block text-gray-600 hover:text-blue-600" onClick={() => setMobileOpen(false)}>Log In</Link>
              <Link to="/register" className="block text-blue-600 font-medium" onClick={() => setMobileOpen(false)}>Sign Up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
