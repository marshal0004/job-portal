import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import useCurrentUser from '../../hooks/useCurrentUser';
import useThemeStore from '../../store/themeStore';
import ThemeToggle from '../ui/ThemeToggle';
import { Briefcase, Bell, User, LogOut, Menu, X, Search, Shield, Building2, ChevronDown, DollarSign, Star, Rss, Users, MessageSquare, FileText, Award, Brain, BookOpen, Layers } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { meAPI } from '../../api/me';
import { authAPI } from '../../api/auth';
import { toast } from 'sonner';

const ROLE_LABELS = {
  JOB_SEEKER: 'Seeker',
  EMPLOYER: 'Employer',
  ADMIN: 'Admin',
};

const ROLE_BADGE_COLORS = {
  JOB_SEEKER: 'bg-blue-50 text-blue-700 border border-blue-100',
  EMPLOYER: 'bg-purple-50 text-purple-700 border border-purple-100',
  ADMIN: 'bg-red-50 text-red-700 border border-red-100',
};

export default function Navbar() {
  const { isAuthenticated, logout, userRole } = useAuthStore();
  const { user } = useCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      meAPI.getUnreadCount().then(res => setUnreadCount(res.data.count || 0)).catch(() => {});
    } else {
      setUnreadCount(0);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  const userName = user?.email ? user.email.split('@')[0] : 'Dashboard';

  return (
    <nav className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Left: Logo + nav links */}
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 group-hover:shadow-indigo-300 transition-shadow">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-extrabold text-gray-900 tracking-tight">
                Job<span className="text-indigo-600">Portal</span>
              </span>
            </Link>
            <div className="hidden lg:flex items-center gap-0.5">
              <Link to="/feed" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <Rss className="w-5 h-5" /> Feed
              </Link>
              <Link to="/network" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <Users className="w-5 h-5" /> Network
              </Link>
              <Link to="/jobs" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <Briefcase className="w-5 h-5" /> Jobs
              </Link>
              <Link to="/seeker/messages" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <MessageSquare className="w-5 h-5" /> Messages
              </Link>
              <Link to="/articles" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <BookOpen className="w-5 h-5" /> Articles
              </Link>
              <Link to="/groups" className="px-2.5 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex flex-col items-center text-[10px] font-medium transition-colors">
                <Layers className="w-5 h-5" /> Groups
              </Link>
            </div>
          </div>

          {/* Right: Auth controls */}
          <div className="hidden md:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {/* Role-based nav links */}
                {userRole === 'JOB_SEEKER' && (
                  <>
                    <Link to="/seeker/ai-matching" className="px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors">
                      <Brain className="w-4 h-4" /> AI Match
                    </Link>
                    <Link to="/seeker/resume-builder" className="px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors">
                      <FileText className="w-4 h-4" /> Resume
                    </Link>
                    <Link to="/seeker/assessments" className="px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors">
                      <Award className="w-4 h-4" /> Assess
                    </Link>
                  </>
                )}
                {userRole === 'EMPLOYER' && (
                  <Link to="/employer/jobs" className="px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors">
                    <Building2 className="w-4 h-4" /> My Jobs
                  </Link>
                )}
                {userRole === 'ADMIN' && (
                  <Link to="/admin/users" className="px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors">
                    <Shield className="w-4 h-4" /> Users
                  </Link>
                )}

                {/* Theme Toggle */}
                <ThemeToggle />

                {/* Notifications bell */}
                <Link to={notificationsPath} className="relative p-2.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-gray-700 rounded-lg transition-colors">
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white dark:ring-gray-800">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                {/* Profile dropdown */}
                <div ref={profileRef} className="relative">
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="flex items-center gap-2 pl-2 pr-3 py-1.5 hover:bg-gray-50 rounded-xl transition-colors"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                      {userName.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-gray-700 max-w-[100px] truncate">{userName}</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {profileOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl shadow-gray-200/50 border border-gray-100 py-2 z-50">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-white text-sm font-bold">
                            {userName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 text-sm truncate">{userName}</p>
                            <div className="flex items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_BADGE_COLORS[userRole] || 'bg-gray-100 text-gray-600'}`}>
                                {ROLE_LABELS[userRole] || userRole}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <Link to={dashboardPath} onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                        <User className="w-4 h-4 text-gray-400" /> Dashboard
                      </Link>
                      {userRole === 'JOB_SEEKER' && (
                        <>
                          <Link to="/seeker/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                            <User className="w-4 h-4 text-gray-400" /> View Profile
                          </Link>
                          <Link to="/seeker/profile-views" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                            <Star className="w-4 h-4 text-gray-400" /> Who Viewed You
                          </Link>
                          <Link to="/seeker/saved" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                            <Briefcase className="w-4 h-4 text-gray-400" /> Saved Jobs
                          </Link>
                        </>
                      )}
                      <button onClick={() => { setProfileOpen(false); handleLogout(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                        <LogOut className="w-4 h-4" /> Log out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="px-4 py-2 text-gray-700 hover:text-indigo-600 font-medium text-sm transition-colors">
                  Log In
                </Link>
                <Link to="/register" className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200">
                  Sign Up Free
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors">
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-1">
          <Link to="/feed" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Feed</Link>
          <Link to="/network" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Network</Link>
          <Link to="/jobs" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Jobs</Link>
          <Link to="/articles" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Articles</Link>
          <Link to="/groups" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Groups</Link>
          <Link to="/companies" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Companies</Link>
          <Link to="/salary-insights" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Salary</Link>
          <Link to="/reviews" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Reviews</Link>

          {isAuthenticated ? (
            <>
              <hr className="border-gray-100 my-2" />
              <Link to={dashboardPath} className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Dashboard</Link>

              {userRole === 'JOB_SEEKER' && (
                <>
                  <Link to="/seeker/ai-matching" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>AI Job Matching</Link>
                  <Link to="/seeker/resume-builder" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Resume Builder</Link>
                  <Link to="/seeker/assessments" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Skill Assessments</Link>
                  <Link to="/seeker/applications" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Applications</Link>
                  <Link to="/seeker/saved" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Saved Jobs</Link>
                  <Link to="/seeker/messages" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Messages</Link>
                </>
              )}
              {userRole === 'EMPLOYER' && (
                <>
                  <Link to="/employer/jobs" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>My Jobs</Link>
                  <Link to="/employer/jobs/new" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Post Job</Link>
                </>
              )}
              {userRole === 'ADMIN' && (
                <>
                  <Link to="/admin/users" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Users</Link>
                  <Link to="/admin/jobs" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Jobs</Link>
                </>
              )}

              <Link to={notificationsPath} className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>
                Notifications {unreadCount > 0 && `(${unreadCount})`}
              </Link>

              <hr className="border-gray-100 my-2" />
              <div className="flex items-center gap-2 px-3 py-2">
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                  {userName.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-sm font-medium text-gray-700">{userName}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_BADGE_COLORS[userRole] || 'bg-gray-100 text-gray-600'}`}>
                  {ROLE_LABELS[userRole] || userRole}
                </span>
              </div>

              <button onClick={() => { handleLogout(); closeMobile(); }} className="block w-full text-left px-3 py-2.5 text-red-600 hover:bg-red-50 rounded-lg font-medium">
                Log Out
              </button>
            </>
          ) : (
            <>
              <hr className="border-gray-100 my-2" />
              <Link to="/login" className="block px-3 py-2.5 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg font-medium" onClick={closeMobile}>Log In</Link>
              <Link to="/register" className="block px-3 py-2.5 bg-indigo-600 text-white rounded-lg font-semibold text-center" onClick={closeMobile}>Sign Up Free</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
