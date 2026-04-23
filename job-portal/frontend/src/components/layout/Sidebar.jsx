import { NavLink } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { cn } from '../../lib/utils';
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
  MessageSquare,
  Network,
  PenLine,
  Award,
} from 'lucide-react';

const seekerLinks = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/seeker/applications', icon: FileText, label: 'Applications' },
  { to: '/seeker/saved', icon: Bookmark, label: 'Saved Jobs' },
  { to: '/seeker/alerts', icon: AlertCircle, label: 'Job Alerts' },
  { to: '/seeker/resume-builder', icon: PenLine, label: 'Resume Builder' },
  { to: '/seeker/assessments', icon: Award, label: 'Skill Assessments' },
  { to: '/seeker/network', icon: Network, label: 'My Network' },
  { to: '/seeker/messages', icon: MessageSquare, label: 'Messages' },
  { to: '/seeker/profile', icon: User, label: 'Profile' },
  { to: '/seeker/notifications', icon: Bell, label: 'Notifications' },
];

const employerLinks = [
  { to: '/employer/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/employer/jobs', icon: Briefcase, label: 'My Jobs' },
  { to: '/employer/jobs/new', icon: PlusCircle, label: 'Post Job' },
  { to: '/employer/company', icon: Building2, label: 'Company Profile' },
];

const adminLinks = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/jobs', icon: Briefcase, label: 'Jobs' },
  { to: '/admin/dashboard', icon: Shield, label: 'Settings' },
];

function Sidebar() {
  const { userRole } = useAuthStore();

  const links =
    userRole === 'ADMIN'
      ? adminLinks
      : userRole === 'EMPLOYER'
      ? employerLinks
      : seekerLinks;

  return (
    <aside className="hidden lg:block w-64 flex-shrink-0">
      <nav className="sticky top-20 space-y-1">
        {links.map((link) => (
          <NavLink
            key={link.to + link.label}
            to={link.to}
            end={link.end || false}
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

export default Sidebar;

export { Sidebar };
