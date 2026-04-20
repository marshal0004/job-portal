import { useState, useEffect } from 'react';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { getNotifications, markNotificationsRead } from '../../api/notifications';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { formatDate } from '../../utils/formatters';
import { toast } from 'sonner';
import { cn } from '../../components/ui/Button';

function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchNotifications = () => {
    setLoading(true);
    getNotifications({ page, page_size: 20 })
      .then((res) => {
        setNotifications(res.data.items || res.data || []);
        setTotalPages(res.data.total_pages || res.data.pages || 1);
      })
      .catch(() => toast.error('Failed to load notifications'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchNotifications();
  }, [page]);

  const handleMarkRead = async (ids) => {
    try {
      await markNotificationsRead(ids);
      fetchNotifications();
    } catch {
      toast.error('Failed to mark as read');
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications
      .filter((n) => !n.is_read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return;
    await handleMarkRead(unreadIds);
    toast.success('All marked as read');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
              <p className="text-gray-500 mt-1">Stay updated on your job search</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="h-4 w-4 mr-1" /> Mark all read
            </Button>
          </div>

          {loading ? (
            <PageLoader />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications"
              description="You'll see updates about your applications here."
            />
          ) : (
            <>
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <Card
                    key={notification.id}
                    className={cn(
                      !notification.is_read && 'border-l-4 border-l-blue-500 bg-blue-50/30'
                    )}
                  >
                    <CardContent className="flex items-start gap-3">
                      <div
                        className={cn(
                          'rounded-full p-2 flex-shrink-0',
                          notification.type === 'application'
                            ? 'bg-blue-100 text-blue-600'
                            : notification.type === 'job_alert'
                            ? 'bg-green-100 text-green-600'
                            : 'bg-gray-100 text-gray-600'
                        )}
                      >
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm', !notification.is_read ? 'font-semibold text-gray-900' : 'text-gray-700')}>
                          {notification.title || notification.message}
                        </p>
                        {(notification.body || notification.description) && (
                          <p className="text-sm text-gray-500 mt-0.5">
                            {notification.body || notification.description}
                          </p>
                        )}
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDate(notification.created_at)}
                        </p>
                      </div>
                      {!notification.is_read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleMarkRead([notification.id])}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export { NotificationsPage };
