import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../ui/Button';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Bookmark,
  Bell,
  Building2,
  PlusCircle,
  Users,
  User,
  AlertCircle,
  Shield,
} from 'lucide-react';

function Sidebar() {
  const { userRole } = useAuthStore();

  const seekerLinks = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/applications', icon: FileText, label: 'Applications' },
    { to: '/saved-jobs', icon: Bookmark, label: 'Saved Jobs' },
    { to: '/alerts', icon: AlertCircle, label: 'Job Alerts' },
    { to: '/profile', icon: User, label: 'Profile' },
    { to: '/notifications', icon: Bell, label: 'Notifications' },
  ];

  const employerLinks = [
    { to: '/employer/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/employer/jobs', icon: Briefcase, label: 'My Jobs' },
    { to: '/employer/jobs/new', icon: PlusCircle, label: 'Post Job' },
    { to: '/employer/profile', icon: Building2, label: 'Company Profile' },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/admin/users', icon: Users, label: 'Users' },
    { to: '/admin/jobs', icon: Briefcase, label: 'Jobs' },
  ];

  const links =
    userRole === 'admin'
      ? adminLinks
      : userRole === 'employer'
      ? employerLinks
      : seekerLinks;

  return (
    <aside className="hidden lg:block w-64 flex-shrink-0">
      <nav className="sticky top-20 space-y-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/dashboard' || link.to === '/employer/dashboard' || link.to === '/admin/dashboard'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              )
            }
          >
            <link.icon className="h-4 w-4" />
            {link.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export { Sidebar };
