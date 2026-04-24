import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { profileViewsAPI } from '../../api/profileViews';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Card, CardContent } from '../../components/ui/Card';
import {
  Eye, TrendingUp, Calendar, Users, Crown,
  User, Clock, BarChart3, ArrowUpRight, ChevronRight
} from 'lucide-react';
import { formatRelativeDate, formatDate } from '../../utils/formatters';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getDayLabel(dateStr, index) {
  if (dateStr) {
    const d = new Date(dateStr);
    return DAYS_OF_WEEK[d.getDay()] || d.getDate();
  }
  return DAYS_OF_WEEK[index % 7] || '';
}

export default function ProfileViewPage() {
  const [stats, setStats] = useState(null);
  const [views, setViews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [hoveredBar, setHoveredBar] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [statsRes, viewsRes] = await Promise.all([
          profileViewsAPI.getStats(),
          profileViewsAPI.getViews({ page, page_size: 20 }),
        ]);
        setStats(statsRes.data);
        setViews(viewsRes.data.items || viewsRes.data || []);
        setPages(viewsRes.data.pages || viewsRes.data.total_pages || 1);
      } catch (err) {
        console.error('Failed to fetch profile views:', err);
        setError('Failed to load profile views');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page]);

  // Compute bar chart data from daily views
  const dailyViews = stats?.daily_views || stats?.daily || [];
  const maxViews = Math.max(...dailyViews.map((d) => d.count || d.views || 0), 1);

  if (loading) return <PageLoader />;

  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center">
        <EmptyState icon={Eye} title={error} description="Please try again later" />
      </div>
    );
  }

  const weekCount = stats?.this_week || stats?.week_count || 0;
  const monthCount = stats?.this_month || stats?.month_count || 0;
  const allTimeCount = stats?.all_time || stats?.total || 0;
  const weekChange = stats?.week_change || stats?.week_diff || null;
  const monthChange = stats?.month_change || stats?.month_diff || null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Eye className="w-7 h-7 text-emerald-600" />
          Who Viewed Your Profile
        </h1>
        <p className="text-gray-500 mt-1">See who's been checking out your profile</p>
      </div>

      {/* Premium Upsell Banner */}
      <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-xl p-5 mb-8 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
          <Crown className="w-6 h-6 text-amber-600" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-amber-900">Unlock full viewer history with Premium</h3>
          <p className="text-sm text-amber-700 mt-0.5">
            See who viewed your profile in the last 90 days and get advanced analytics with Premium
          </p>
        </div>
        <button className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 transition-colors flex-shrink-0 inline-flex items-center gap-1">
          Try Premium
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="text-center">
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-2">
              <Calendar className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{weekCount}</p>
            <p className="text-sm text-gray-500">Views this week</p>
            {weekChange !== null && (
              <p className={`text-xs mt-1 flex items-center justify-center gap-1 ${weekChange >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                <ArrowUpRight className={`w-3 h-3 ${weekChange < 0 ? 'rotate-90' : ''}`} />
                {weekChange >= 0 ? '+' : ''}{weekChange}% vs last week
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="text-center">
            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-2">
              <TrendingUp className="w-5 h-5 text-purple-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{monthCount}</p>
            <p className="text-sm text-gray-500">Views this month</p>
            {monthChange !== null && (
              <p className={`text-xs mt-1 flex items-center justify-center gap-1 ${monthChange >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                <ArrowUpRight className={`w-3 h-3 ${monthChange < 0 ? 'rotate-90' : ''}`} />
                {monthChange >= 0 ? '+' : ''}{monthChange}% vs last month
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="text-center">
            <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-2">
              <BarChart3 className="w-5 h-5 text-teal-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{allTimeCount}</p>
            <p className="text-sm text-gray-500">All-time views</p>
          </CardContent>
        </Card>
      </div>

      {/* View Chart */}
      <Card className="mb-8">
        <CardContent>
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600" />
            Daily View Activity
          </h3>
          {dailyViews.length > 0 ? (
            <div className="relative">
              <div className="flex items-end gap-1.5 h-44">
                {dailyViews.map((day, i) => {
                  const count = day.count || day.views || 0;
                  const height = maxViews > 0 ? (count / maxViews) * 100 : 0;
                  const isHovered = hoveredBar === i;
                  return (
                    <div
                      key={i}
                      className="flex-1 flex flex-col items-center gap-1 relative"
                      onMouseEnter={() => setHoveredBar(i)}
                      onMouseLeave={() => setHoveredBar(null)}
                    >
                      {/* Tooltip */}
                      {isHovered && (
                        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-gray-900 text-white text-xs rounded-md whitespace-nowrap z-10">
                          {day.date ? formatDate(day.date) : `Day ${i + 1}`}: {count} views
                        </div>
                      )}
                      <span className="text-[10px] text-gray-400 font-medium">{count}</span>
                      <div
                        className={`w-full rounded-t-sm transition-all min-h-[4px] ${
                          isHovered
                            ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                            : 'bg-gradient-to-t from-emerald-500 to-emerald-300'
                        }`}
                        style={{ height: `${Math.max(height, 3)}%` }}
                      />
                      <span className="text-[10px] text-gray-400 mt-1">
                        {getDayLabel(day.date, i)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <BarChart3 className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">View activity will appear here as your profile gets views</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Viewers List */}
      <Card>
        <CardContent>
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            Recent Viewers
          </h3>
          {views.length === 0 ? (
            <EmptyState
              icon={Eye}
              title="No profile views yet"
              description="When someone views your profile, they'll appear here"
            />
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {views.map((view, i) => (
                <Link
                  key={view.id || i}
                  to={`/profile/${view.viewer?.id || view.user_id}`}
                  className="flex items-center gap-3 p-3 -mx-3 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  {view.viewer?.avatar ? (
                    <img
                      src={view.viewer.avatar}
                      alt=""
                      className="w-11 h-11 rounded-full object-cover flex-shrink-0 ring-2 ring-gray-100"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-emerald-600" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 group-hover:text-emerald-600 transition-colors">
                      {view.viewer?.full_name || view.viewer?.name || 'Anonymous'}
                    </p>
                    {view.viewer?.headline && (
                      <p className="text-xs text-gray-500 truncate">{view.viewer.headline}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-400 flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {formatRelativeDate(view.viewed_at || view.created_at)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-gray-100">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
              >
                Previous
              </button>
              <span className="text-sm text-gray-500">Page {page} of {pages}</span>
              <button
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page >= pages}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
