import { useState, useEffect } from 'react';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import client from '../../api/client';
import { Users, Search, Shield, UserCheck, UserX, Mail } from 'lucide-react';
import { formatDate, getInitials } from '../../utils/formatters';
import { toast } from 'sonner';

function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [toggleUser, setToggleUser] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchUsers = () => {
    setLoading(true);
    client
      .get('/api/v1/admin/users', { params: { q: search, page, page_size: 12 } })
      .then((res) => {
        setUsers(res.data.items || res.data || []);
        setTotalPages(res.data.total_pages || res.data.pages || 1);
      })
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, [page, search]);

  const handleToggleStatus = async () => {
    if (!toggleUser) return;
    try {
      setToggling(true);
      const newStatus = toggleUser.status === 'active' ? 'suspended' : 'active';
      await client.patch(`/api/v1/admin/users/${toggleUser.id}/status`, { status: newStatus });
      toast.success(`User ${newStatus}`);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update status');
    } finally {
      setToggling(false);
      setToggleUser(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Users</h1>
              <p className="text-gray-500 mt-1">Manage platform users</p>
            </div>
          </div>

          <div className="w-full sm:w-72">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search users..."
                className="pl-10"
              />
            </div>
          </div>

          {loading ? (
            <PageLoader />
          ) : users.length === 0 ? (
            <EmptyState icon={Users} title="No users found" />
          ) : (
            <>
              <div className="space-y-3">
                {users.map((user) => (
                  <Card key={user.id}>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
                            {getInitials(user.full_name || user.email)}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {user.full_name || 'Unknown'}
                            </p>
                            <p className="text-sm text-gray-500 flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {user.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant={user.role === 'employer' ? 'info' : user.role === 'admin' ? 'purple' : 'default'}>
                            {user.role}
                          </Badge>
                          <Badge variant={user.status === 'active' ? 'success' : 'danger'}>
                            {user.status}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setToggleUser(user)}
                          >
                            {user.status === 'active' ? (
                              <><UserX className="h-3 w-3 mr-1" /> Suspend</>
                            ) : (
                              <><UserCheck className="h-3 w-3 mr-1" /> Activate</>
                            )}
                          </Button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-400 mt-2">
                        Joined {formatDate(user.created_at)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!toggleUser}
        onClose={() => setToggleUser(null)}
        onConfirm={handleToggleStatus}
        title={toggleUser?.status === 'active' ? 'Suspend User' : 'Activate User'}
        message={
          toggleUser?.status === 'active'
            ? `Are you sure you want to suspend ${toggleUser?.full_name || toggleUser?.email}?`
            : `Are you sure you want to activate ${toggleUser?.full_name || toggleUser?.email}?`
        }
        confirmLabel={toggleUser?.status === 'active' ? 'Suspend' : 'Activate'}
        variant={toggleUser?.status === 'active' ? 'danger' : 'primary'}
        loading={toggling}
      />
    </div>
  );
}

export { AdminUsersPage };
