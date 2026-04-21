import { useState, useEffect } from 'react';
import {
  Users,
  Briefcase,
  FileText,
  TrendingUp,
  UserPlus,
  Activity,
} from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Badge } from '../../components/ui/Badge';
import client from '../../api/client';
import { Sidebar } from '../../components/layout/Sidebar';
import { adminAPI } from '../../api/admin';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get('/admin/dashboard')
      .then((res) => setStats(res.data))
      .catch(() => setStats({}))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const statCards = [
    { icon: Users, label: 'Total Users', value: stats?.total_users || 0, color: 'bg-blue-50 text-blue-600' },
    { icon: Briefcase, label: 'Total Jobs', value: stats?.total_jobs || 0, color: 'bg-green-50 text-green-600' },
    { icon: FileText, label: 'Total Applications', value: stats?.total_applications || 0, color: 'bg-purple-50 text-purple-600' },
    { icon: UserPlus, label: 'New Users (30d)', value: stats?.new_users_30d || 0, color: 'bg-cyan-50 text-cyan-600' },
    { icon: Activity, label: 'Active Jobs', value: stats?.active_jobs || 0, color: 'bg-yellow-50 text-yellow-600' },
    { icon: TrendingUp, label: 'Growth Rate', value: `${stats?.growth_rate || 0}%`, color: 'bg-emerald-50 text-emerald-600' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-500 mt-1">Platform overview and metrics</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {statCards.map((stat) => (
              <Card key={stat.label}>
                <CardContent className="flex items-center gap-4">
                  <div className={`rounded-lg p-3 ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                    <p className="text-sm text-gray-500">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


