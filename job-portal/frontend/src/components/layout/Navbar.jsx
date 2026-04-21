import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import useCurrentUser from '../../hooks/useCurrentUser';
import { Briefcase, Bell, User, LogOut, Menu, X, Search, Shield, Building2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { meAPI } from '../../api/me';
import { authAPI } from '../../api/auth';
import { toast } from 'sonner';

const ROLE_LABELS = {
  JOB_SEEKER: 'Seeker',
  EMPLOYER: 'Employer',
  ADMIN: 'Admin',
};

const ROLE_BADGE_COLORS = {
  JOB_SEEKER: 'bg-blue-100 text-blue-700',
  EMPLOYER: 'bg-purple-100 text-purple-700',
  ADMIN: 'bg-red-100 text-red-700',
};

export default function Navbar() {
  const { isAuthenticated, logout, userRole } = useAuthStore();
  const { user } = useCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      meAPI.getUnreadCount().then(res => setUnreadCount(res.data.count || 0)).catch(() => {});
    } else {
      setUnreadCount(0);
    }
  }, [isAuthenticated]);

  const handleLogout = async () => {
    try { await authAPI.logout(); } catch {}
    logout();
    navigate('/');
    toast.success('Logged out');
  };

  const dashboardPath =
    userRole === 'EMPLOYER' ? '/employer/dashboard'
    : userRole === 'ADMIN' ? '/admin/dashboard'
    : '/dashboard';

  const notificationsPath =
    userRole === 'EMPLOYER' ? '/employer/dashboard'
    : userRole === 'ADMIN' ? '/admin/dashboard'
    : '/seeker/notifications';

  const closeMobile = () => setMobileOpen(false);

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Left: Logo + nav links */}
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

          {/* Right: Auth controls */}
          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                {/* Role-based nav links */}
                {userRole === 'JOB_SEEKER' && (
                  <>
                    <Link to="/seeker/saved" className="text-gray-600 hover:text-blue-600">Saved</Link>
                    <Link to="/seeker/applications" className="text-gray-600 hover:text-blue-600">Applications</Link>
                  </>
                )}
                {userRole === 'EMPLOYER' && (
                  <>
                    <Link to="/employer/jobs" className="text-gray-600 hover:text-blue-600 flex items-center gap-1">
                      <Building2 className="w-4 h-4" /> My Jobs
                    </Link>
                  </>
                )}
                {userRole === 'ADMIN' && (
                  <>
                    <Link to="/admin/users" className="text-gray-600 hover:text-blue-600 flex items-center gap-1">
                      <Shield className="w-4 h-4" /> Users
                    </Link>
                  </>
                )}

                {/* Notifications bell */}
                <Link to={notificationsPath} className="relative p-2 text-gray-600 hover:text-blue-600">
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                {/* Dashboard link + user info */}
                <Link to={dashboardPath} className="flex items-center gap-2 text-gray-600 hover:text-blue-600">
                  <User className="w-5 h-5" />
                  <span className="text-sm">{user?.email ? user.email.split('@')[0] : 'Dashboard'}</span>
                </Link>

                {/* Role badge */}
                {userRole && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_BADGE_COLORS[userRole] || 'bg-gray-100 text-gray-600'}`}>
                    {ROLE_LABELS[userRole] || userRole}
                  </span>
                )}

                {/* Logout */}
                <button onClick={handleLogout} className="p-2 text-gray-500 hover:text-red-600" title="Log out">
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-gray-600 hover:text-blue-600 font-medium">Log In</Link>
                <Link to="/register" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">
                  Sign Up
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden p-2">
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
          <Link to="/jobs" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Find Jobs</Link>
          <Link to="/companies" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Companies</Link>

          {isAuthenticated ? (
            <>
              <hr className="border-gray-100" />
              <Link to={dashboardPath} className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Dashboard</Link>

              {userRole === 'JOB_SEEKER' && (
                <>
                  <Link to="/seeker/applications" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Applications</Link>
                  <Link to="/seeker/saved" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Saved Jobs</Link>
                  <Link to="/seeker/alerts" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Job Alerts</Link>
                </>
              )}
              {userRole === 'EMPLOYER' && (
                <>
                  <Link to="/employer/jobs" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>My Jobs</Link>
                  <Link to="/employer/jobs/new" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Post Job</Link>
                </>
              )}
              {userRole === 'ADMIN' && (
                <>
                  <Link to="/admin/users" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Users</Link>
                  <Link to="/admin/jobs" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Jobs</Link>
                </>
              )}

              <Link to={notificationsPath} className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>
                Notifications {unreadCount > 0 && `(${unreadCount})`}
              </Link>

              <div className="flex items-center gap-2 pt-2">
                <span className="text-sm text-gray-500">{user?.email?.split('@')[0]}</span>
                {userRole && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_BADGE_COLORS[userRole] || 'bg-gray-100 text-gray-600'}`}>
                    {ROLE_LABELS[userRole] || userRole}
                  </span>
                )}
              </div>

              <button onClick={() => { handleLogout(); closeMobile(); }} className="block text-red-600 hover:text-red-700">
                Log Out
              </button>
            </>
          ) : (
            <>
              <hr className="border-gray-100" />
              <Link to="/login" className="block text-gray-600 hover:text-blue-600" onClick={closeMobile}>Log In</Link>
              <Link to="/register" className="block text-blue-600 font-medium" onClick={closeMobile}>Sign Up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
