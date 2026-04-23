import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { groupsAPI } from '../../api/groups';
import { postsAPI } from '../../api/posts';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import useAuthStore from '../../store/authStore';
import {
  ArrowLeft, Users, Lock, Globe, UserPlus, LogOut,
  MessageSquare, Send, User, Heart, Clock,
  Settings, UsersRound, Image, Smile, MoreHorizontal, Search
} from 'lucide-react';
import { formatRelativeDate } from '../../utils/formatters';
import { toast } from 'sonner';

export default function GroupDetailPage() {
  const { group_id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [joinLoading, setJoinLoading] = useState(false);

  // Posts
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postContent, setPostContent] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postsPage, setPostsPage] = useState(1);
  const [postsPages, setPostsPages] = useState(1);

  // Members
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    setError(null);
    groupsAPI.getGroup(group_id)
      .then((res) => setGroup(res.data))
      .catch((err) => {
        setError('Failed to load group');
        console.error(err);
      })
      .finally(() => setLoading(false));
  }, [group_id]);

  const fetchPosts = useCallback(async () => {
    setPostsLoading(true);
    try {
      const res = await groupsAPI.getGroupPosts(group_id, { page: postsPage, page_size: 10 });
      setPosts(res.data.items || res.data || []);
      setPostsPages(res.data.pages || res.data.total_pages || 1);
    } catch {
      setPosts([]);
    } finally {
      setPostsLoading(false);
    }
  }, [group_id, postsPage]);

  const fetchMembers = useCallback(async () => {
    setMembersLoading(true);
    try {
      const res = await groupsAPI.getMembers(group_id, { page: 1, page_size: 50 });
      setMembers(res.data.items || res.data || []);
    } catch {
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [group_id]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleJoinLeave = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    setJoinLoading(true);
    try {
      if (group.is_member) {
        await groupsAPI.leaveGroup(group_id);
        toast.success('Left group');
      } else {
        await groupsAPI.joinGroup(group_id);
        toast.success('Joined group!');
      }
      setGroup((prev) => ({
        ...prev,
        is_member: !prev.is_member,
        members_count: (prev.members_count || 0) + (prev.is_member ? -1 : 1),
      }));
      fetchMembers();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update membership');
    } finally {
      setJoinLoading(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postContent.trim()) return;
    setSubmittingPost(true);
    try {
      await groupsAPI.createGroupPost(group_id, { content: postContent });
      toast.success('Post created!');
      setPostContent('');
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create post');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleToggleLike = async (postId, isLiked) => {
    try {
      await postsAPI.toggleLike(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                is_liked: !isLiked,
                likes_count: (p.likes_count || 0) + (isLiked ? -1 : 1),
              }
            : p
        )
      );
    } catch {
      toast.error('Failed to toggle like');
    }
  };

  const filteredMembers = memberSearch
    ? members.filter((m) =>
        (m.full_name || m.name || '').toLowerCase().includes(memberSearch.toLowerCase())
      )
    : members;

  if (loading) return <PageLoader />;

  if (error || !group) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <EmptyState
          icon={Users}
          title={error || "Group not found"}
          description="This group may have been removed or doesn't exist."
        />
        <Link to="/groups">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Groups
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-emerald-600 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Groups
      </Link>

      {/* Group Header */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-8">
        <div className="h-40 sm:h-52 bg-gradient-to-br from-emerald-200 via-teal-100 to-cyan-100 relative overflow-hidden">
          {group.cover_image && (
            <img src={group.cover_image} alt="" className="w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
        </div>
        <div className="p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-900">{group.name}</h1>
                <Badge variant={group.privacy === 'private' ? 'warning' : 'success'} className="gap-1">
                  {group.privacy === 'private' ? (
                    <><Lock className="w-3 h-3" /> Private</>
                  ) : (
                    <><Globe className="w-3 h-3" /> Public</>
                  )}
                </Badge>
              </div>
              <p className="text-gray-600 mb-3 max-w-2xl">{group.description || 'No description'}</p>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" />
                  {group.members_count || 0} members
                </span>
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  {group.posts_count || 0} posts
                </span>
                {group.created_at && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    Created {formatRelativeDate(group.created_at)}
                  </span>
                )}
              </div>
            </div>
            {isAuthenticated && (
              <Button
                variant={group.is_member ? 'outline' : 'primary'}
                onClick={handleJoinLeave}
                loading={joinLoading}
                className="shrink-0"
              >
                {group.is_member ? (
                  <><LogOut className="w-4 h-4 mr-1" /> Leave Group</>
                ) : (
                  <><UserPlus className="w-4 h-4 mr-1" /> Join Group</>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Posts Feed - Left */}
        <div className="flex-1 min-w-0">
          {/* Post Composer */}
          {isAuthenticated && group.is_member && (
            <Card className="mb-6">
              <CardContent>
                <form onSubmit={handleCreatePost}>
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-emerald-600" />
                    </div>
                    <textarea
                      value={postContent}
                      onChange={(e) => setPostContent(e.target.value)}
                      placeholder="Share something with the group..."
                      rows={3}
                      className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-between pl-13">
                    <div className="flex items-center gap-2 ml-13">
                      <button type="button" className="p-2 text-gray-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition-colors">
                        <Image className="w-4 h-4" />
                      </button>
                      <button type="button" className="p-2 text-gray-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition-colors">
                        <Smile className="w-4 h-4" />
                      </button>
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingPost || !postContent.trim()}
                      loading={submittingPost}
                    >
                      <Send className="w-4 h-4 mr-1" />
                      Post
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Not a member notice */}
          {isAuthenticated && !group.is_member && group.privacy === 'private' && (
            <Card className="mb-6">
              <CardContent className="text-center py-6">
                <Lock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600 font-medium mb-1">This is a private group</p>
                <p className="text-sm text-gray-400">Join this group to see and create posts</p>
              </CardContent>
            </Card>
          )}

          {/* Posts List */}
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
            Discussion
          </h2>

          {postsLoading ? (
            <div className="text-center py-8">
              <div className="w-6 h-6 animate-spin rounded-full border-2 border-gray-200 border-t-emerald-600 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Loading posts...</p>
            </div>
          ) : posts.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">No posts yet</p>
                <p className="text-sm text-gray-400 mt-1">Be the first to start a discussion!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <Card key={post.id} className="hover:shadow-sm transition-shadow">
                  <CardContent>
                    <div className="flex items-start gap-3 mb-3">
                      <Link to={`/profile/${post.author?.id}`} className="flex-shrink-0">
                        {post.author?.avatar ? (
                          <img src={post.author.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                            <User className="w-5 h-5 text-emerald-600" />
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <Link to={`/profile/${post.author?.id}`} className="font-semibold text-gray-900 hover:text-emerald-600 text-sm">
                              {post.author?.full_name || post.author?.name || 'User'}
                            </Link>
                            <p className="text-xs text-gray-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeDate(post.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap mb-4 pl-13">{post.content}</p>
                    <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => handleToggleLike(post.id, post.is_liked)}
                        className={`flex items-center gap-1.5 text-sm transition-colors ${
                          post.is_liked ? 'text-red-500' : 'text-gray-500 hover:text-red-500'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${post.is_liked ? 'fill-red-500' : ''}`} />
                        {post.likes_count || 0}
                      </button>
                      <span className="flex items-center gap-1.5 text-sm text-gray-500">
                        <MessageSquare className="w-4 h-4" />
                        {post.comments_count || 0}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {/* Posts Pagination */}
              {postsPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    onClick={() => setPostsPage((p) => Math.max(1, p - 1))}
                    disabled={postsPage <= 1}
                    className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-500">Page {postsPage} of {postsPages}</span>
                  <button
                    onClick={() => setPostsPage((p) => Math.min(postsPages, p + 1))}
                    disabled={postsPage >= postsPages}
                    className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Members Sidebar - Right */}
        <div className="lg:w-80 flex-shrink-0">
          <Card>
            <CardContent>
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                Members ({group.members_count || 0})
              </h3>

              {/* Member Search */}
              {members.length > 5 && (
                <div className="relative mb-3">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search members..."
                    className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              )}

              {membersLoading ? (
                <div className="text-center py-4 text-sm text-gray-400">Loading...</div>
              ) : filteredMembers.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">
                  {memberSearch ? 'No members found' : 'No members yet'}
                </p>
              ) : (
                <div className="space-y-1 max-h-[500px] overflow-y-auto">
                  {filteredMembers.map((member) => (
                    <Link
                      key={member.id || member.user_id}
                      to={`/profile/${member.id || member.user_id}`}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors group"
                    >
                      {member.avatar ? (
                        <img src={member.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center">
                          <User className="w-4 h-4 text-emerald-600" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 group-hover:text-emerald-600 truncate transition-colors">
                          {member.full_name || member.name || 'User'}
                        </p>
                        {member.headline && (
                          <p className="text-xs text-gray-400 truncate">{member.headline}</p>
                        )}
                      </div>
                      {member.role === 'admin' && (
                        <Badge variant="info" className="text-[10px]">Admin</Badge>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Group Info Card */}
          <Card className="mt-6">
            <CardContent>
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-600" />
                Group Info
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Privacy</span>
                  <Badge variant={group.privacy === 'private' ? 'warning' : 'success'}>
                    {group.privacy === 'private' ? 'Private' : 'Public'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Members</span>
                  <span className="font-medium text-gray-900">{group.members_count || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Posts</span>
                  <span className="font-medium text-gray-900">{group.posts_count || 0}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
