import { useState, useEffect, useRef } from 'react';
import {
  Users, Briefcase, FileText, TrendingUp, UserPlus, Activity,
  BarChart3, Award, Globe, Eye,
} from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Badge } from '../../components/ui/Badge';
import client from '../../api/client';
import { Sidebar } from '../../components/layout/Sidebar';
import { adminAPI } from '../../api/admin';

function useCountUp(end, duration = 1500) {
  const [count, setCount] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    if (!end && end !== 0) return;
    const startTime = performance.now();
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * end));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [end, duration]);

  return count;
}

function AnimatedCounter({ value, suffix = '' }) {
  const count = useCountUp(typeof value === 'number' ? value : 0);
  return <span>{count.toLocaleString()}{suffix}</span>;
}

function BarChart({ data = [], maxItems = 12, label = 'Value', color = 'from-indigo-500 to-purple-500' }) {
  const max = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="space-y-2">
      {data.slice(0, maxItems).map((item, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="text-xs text-gray-500 w-24 truncate shrink-0 text-right">{item.label}</span>
          <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${color} rounded-full transition-all duration-700`}
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
          <span className="text-xs font-medium text-gray-700 w-12 text-right">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      client.get('/admin/dashboard').catch(() => ({ data: {} })),
      adminAPI.getAnalytics().catch(() => ({ data: null })),
    ])
      .then(([statsRes, analyticsRes]) => {
        setStats(statsRes.data);
        setAnalytics(analyticsRes.data);
      })
      .catch(() => {
        setStats({});
        setAnalytics(null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const statCards = [
    { icon: Users, label: 'Total Users', value: stats?.total_users || 0, color: 'bg-blue-50 text-blue-600' },
    { icon: Briefcase, label: 'Total Jobs', value: stats?.total_jobs || 0, color: 'bg-green-50 text-green-600' },
    { icon: FileText, label: 'Total Applications', value: stats?.total_applications || 0, color: 'bg-purple-50 text-purple-600' },
    { icon: UserPlus, label: 'New Users (30d)', value: stats?.new_users_30d || 0, color: 'bg-cyan-50 text-cyan-600' },
    { icon: Activity, label: 'Active Jobs', value: stats?.active_jobs || 0, color: 'bg-yellow-50 text-yellow-600' },
    { icon: TrendingUp, label: 'Growth Rate', value: stats?.growth_rate || 0, suffix: '%', color: 'bg-emerald-50 text-emerald-600' },
  ];

  // Charts data from analytics
  const jobsPerMonth = analytics?.jobs_per_month || analytics?.jobs_by_month || [];
  const applicationsPerMonth = analytics?.applications_per_month || analytics?.applications_by_month || [];
  const userRegistrations = analytics?.user_registrations || analytics?.users_by_month || [];
  const topCompanies = analytics?.top_companies || [];
  const topSkills = analytics?.top_skills || [];
  const platformGrowth = analytics?.platform_growth || {};

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-500 mt-1">Platform overview and analytics</p>
          </div>

          {/* Stats Cards with Animated Counters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {statCards.map((stat) => (
              <Card key={stat.label}>
                <CardContent className="flex items-center gap-4">
                  <div className={`rounded-lg p-3 ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">
                      <AnimatedCounter value={stat.value} suffix={stat.suffix || ''} />
                    </p>
                    <p className="text-sm text-gray-500">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Platform Growth Metrics */}
          {platformGrowth && Object.keys(platformGrowth).length > 0 && (
            <Card>
              <CardContent>
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600" /> Platform Growth
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {Object.entries(platformGrowth).map(([key, value]) => (
                    <div key={key} className="text-center bg-gray-50 rounded-xl p-3">
                      <div className="text-xl font-bold text-gray-900">
                        {typeof value === 'number' ? <AnimatedCounter value={value} suffix="%" /> : value}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">{key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Jobs Posted Per Month */}
            {(jobsPerMonth.length > 0) && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-indigo-600" /> Jobs Posted Per Month
                  </h3>
                  <BarChart data={jobsPerMonth.map(d => ({
                    label: d.month || d.label || d.name,
                    value: d.count || d.value || d.jobs || 0,
                  }))} color="from-indigo-500 to-blue-500" />
                </CardContent>
              </Card>
            )}

            {/* Applications Per Month */}
            {(applicationsPerMonth.length > 0) && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-purple-600" /> Applications Per Month
                  </h3>
                  <BarChart data={applicationsPerMonth.map(d => ({
                    label: d.month || d.label || d.name,
                    value: d.count || d.value || d.applications || 0,
                  }))} color="from-purple-500 to-pink-500" />
                </CardContent>
              </Card>
            )}
          </div>

          {/* User Registrations Chart */}
          {(userRegistrations.length > 0) && (
            <Card>
              <CardContent>
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-600" /> User Registrations
                </h3>
                <BarChart data={userRegistrations.map(d => ({
                  label: d.month || d.label || d.name,
                  value: d.count || d.value || d.users || 0,
                }))} maxItems={12} color="from-emerald-500 to-teal-500" />
              </CardContent>
            </Card>
          )}

          {/* Bottom Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Companies by Job Count */}
            {(topCompanies.length > 0) && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Globe className="w-5 h-5 text-blue-600" /> Top Companies by Jobs
                  </h3>
                  <div className="space-y-3">
                    {topCompanies.slice(0, 8).map((company, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-xs font-bold text-gray-400 w-6">#{i + 1}</span>
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center text-indigo-700 font-bold text-xs shrink-0">
                          {(company.name || 'C').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{company.name}</p>
                        </div>
                        <Badge>{company.job_count || company.count || 0} jobs</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Top Skills in Demand */}
            {(topSkills.length > 0) && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Award className="w-5 h-5 text-yellow-600" /> Top Skills in Demand
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {topSkills.slice(0, 20).map((skill, i) => {
                      const skillName = typeof skill === 'string' ? skill : skill.name || skill.skill;
                      const skillCount = typeof skill === 'object' ? (skill.count || skill.demand || 0) : 0;
                      return (
                        <div key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium">
                          {skillName}
                          {skillCount > 0 && <span className="text-xs text-indigo-400">({skillCount})</span>}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Fallback: No analytics data */}
          {!analytics && (
            <Card>
              <CardContent className="text-center py-8">
                <BarChart3 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">Analytics data is not yet available. Check back later for detailed platform insights.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
