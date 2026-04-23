import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { groupsAPI } from '../../api/groups';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import useAuthStore from '../../store/authStore';
import {
  Users, Search, Plus, Lock, Globe, UserPlus, LogOut,
  MessageSquare, UsersRound, Hash, Filter
} from 'lucide-react';
import { toast } from 'sonner';
import useDebounce from '../../hooks/useDebounce';

const PRIVACY_OPTIONS = [
  { value: 'public', label: 'Public - Anyone can discover and join', icon: Globe },
  { value: 'private', label: 'Private - Admin approval required', icon: Lock },
];

export default function GroupsPage() {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [groups, setGroups] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joinLoading, setJoinLoading] = useState({});
  const [privacyFilter, setPrivacyFilter] = useState('');

  const q = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const debouncedQ = useDebounce(q, 300);

  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    privacy: 'public',
    cover_image: '',
  });

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, page_size: 12 };
      if (debouncedQ) params.q = debouncedQ;
      if (privacyFilter) params.privacy = privacyFilter;
      const res = await groupsAPI.getGroups(params);
      setGroups(res.data.items || res.data || []);
      setTotal(res.data.total || 0);
      setPages(res.data.pages || res.data.total_pages || 1);
    } catch (err) {
      console.error('Failed to fetch groups:', err);
      setError('Failed to load groups. Please try again.');
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, privacyFilter, page]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createForm.name.trim()) {
      toast.error('Please enter a group name');
      return;
    }
    setCreating(true);
    try {
      const res = await groupsAPI.createGroup(createForm);
      toast.success('Group created successfully!');
      setShowCreateModal(false);
      setCreateForm({ name: '', description: '', privacy: 'public', cover_image: '' });
      navigate(`/groups/${res.data.id || res.data.group_id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinLeave = async (group) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setJoinLoading((prev) => ({ ...prev, [group.id]: true }));
    try {
      if (group.is_member) {
        await groupsAPI.leaveGroup(group.id);
        toast.success('Left group');
      } else {
        await groupsAPI.joinGroup(group.id);
        toast.success('Joined group!');
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === group.id
            ? {
                ...g,
                is_member: !g.is_member,
                members_count: (g.members_count || 0) + (g.is_member ? -1 : 1),
              }
            : g
        )
      );
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update membership');
    } finally {
      setJoinLoading((prev) => ({ ...prev, [group.id]: false }));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-7 h-7 text-emerald-600" />
            Groups
          </h1>
          <p className="text-gray-500 mt-1">Join communities and connect with professionals</p>
        </div>
        {isAuthenticated && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create Group
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Search groups..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={privacyFilter}
            onChange={(e) => setPrivacyFilter(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
          >
            <option value="">All Groups</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <PageLoader />
      ) : error ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-red-400" />
          </div>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={fetchGroups}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No groups found"
          description="Try adjusting your search or create a new group"
          action={
            isAuthenticated ? (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="w-4 h-4 mr-1" /> Create Group
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">
            <span className="font-semibold text-gray-900">{total}</span> group{total !== 1 ? 's' : ''} found
          </p>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => (
              <div
                key={group.id}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg hover:border-emerald-200 transition-all group"
              >
                {/* Cover */}
                <Link to={`/groups/${group.id}`}>
                  <div className="h-32 bg-gradient-to-br from-emerald-50 to-teal-50 relative overflow-hidden">
                    {group.cover_image ? (
                      <img src={group.cover_image} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <UsersRound className="w-10 h-10 text-emerald-300" />
                      </div>
                    )}
                    {/* Privacy Badge */}
                    <div className="absolute top-3 right-3">
                      <Badge variant={group.privacy === 'private' ? 'warning' : 'success'} className="gap-1">
                        {group.privacy === 'private' ? (
                          <><Lock className="w-3 h-3" /> Private</>
                        ) : (
                          <><Globe className="w-3 h-3" /> Public</>
                        )}
                      </Badge>
                    </div>
                  </div>
                </Link>

                <div className="p-5">
                  <Link to={`/groups/${group.id}`}>
                    <h3 className="text-base font-semibold text-gray-900 group-hover:text-emerald-600 transition-colors mb-1">
                      {group.name}
                    </h3>
                  </Link>
                  <p className="text-sm text-gray-500 line-clamp-2 mb-4">
                    {group.description || 'No description'}
                  </p>

                  {/* Stats */}
                  <div className="flex items-center gap-4 text-xs text-gray-400 mb-4">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {group.members_count || 0} members
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {group.posts_count || 0} posts
                    </span>
                  </div>

                  {/* Join/Leave Button */}
                  {isAuthenticated && (
                    <button
                      onClick={() => handleJoinLeave(group)}
                      disabled={joinLoading[group.id]}
                      className={`w-full py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
                        group.is_member
                          ? 'bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-600 border border-gray-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {joinLoading[group.id] ? (
                        <span className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          Loading...
                        </span>
                      ) : group.is_member ? (
                        <span className="flex items-center justify-center gap-1.5">
                          <LogOut className="w-3.5 h-3.5" /> Leave Group
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-1.5">
                          <UserPlus className="w-3.5 h-3.5" /> Join Group
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} pages={pages} onPageChange={(p) => updateParam('page', p.toString())} />
        </>
      )}

      {/* Create Group Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Group"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Group Name *</label>
            <input
              type="text"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="e.g. Frontend Developers Community"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              placeholder="What is this group about?"
              rows={3}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Privacy</label>
            <div className="space-y-2">
              {PRIVACY_OPTIONS.map(({ value, label, icon: Icon }) => (
                <label
                  key={value}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    createForm.privacy === value
                      ? 'border-emerald-300 bg-emerald-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="privacy"
                    value={value}
                    checked={createForm.privacy === value}
                    onChange={(e) => setCreateForm({ ...createForm, privacy: e.target.value })}
                    className="sr-only"
                  />
                  <Icon className={`w-5 h-5 ${createForm.privacy === value ? 'text-emerald-600' : 'text-gray-400'}`} />
                  <span className={`text-sm ${createForm.privacy === value ? 'text-emerald-700 font-medium' : 'text-gray-600'}`}>
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cover Image URL</label>
            <input
              type="url"
              value={createForm.cover_image}
              onChange={(e) => setCreateForm({ ...createForm, cover_image: e.target.value })}
              placeholder="https://example.com/cover.jpg"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" type="button" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              <Plus className="w-4 h-4 mr-1" />
              Create Group
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
