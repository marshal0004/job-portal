import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import client from '../../api/client';
import { postsAPI } from '../../api/posts';
import { endorsementsAPI } from '../../api/endorsements';
import { connectionsAPI } from '../../api/connections';
import { profileViewsAPI } from '../../api/profileViews';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import useAuthStore from '../../store/authStore';
import {
  User, MapPin, Building2, Link as LinkIcon, Mail, Calendar,
  Briefcase, GraduationCap, Heart, MessageCircle, Send,
  UserPlus, UserCheck, Clock, ThumbsUp, PenLine, Share2,
  Award, Users, Globe, ExternalLink
} from 'lucide-react';
import { formatRelativeDate, formatDate } from '../../utils/formatters';
import { toast } from 'sonner';

const TABS = [
  { key: 'posts', label: 'Posts', icon: MessageCircle },
  { key: 'about', label: 'About', icon: User },
  { key: 'activity', label: 'Activity', icon: Clock },
  { key: 'endorsements', label: 'Endorsements', icon: Award },
];

export default function UserProfilePage() {
  const { user_id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, userRole } = useAuthStore();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('posts');
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Tab data
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [endorsements, setEndorsements] = useState([]);
  const [endorsementsLoading, setEndorsementsLoading] = useState(false);

  // Record profile view on mount
  useEffect(() => {
    if (user_id && isAuthenticated) {
      profileViewsAPI.recordView(user_id).catch(() => {});
    }
  }, [user_id, isAuthenticated]);

  // Fetch profile
  useEffect(() => {
    setLoading(true);
    setError(null);
    client.get(`/users/${user_id}`)
      .then((res) => {
        setProfile(res.data);
      })
      .catch(() => {
        // Try alternative endpoint
        return client.get(`/profile/${user_id}`)
          .then((res) => setProfile(res.data))
          .catch(() => {
            setError('Failed to load profile');
          });
      })
      .finally(() => setLoading(false));
  }, [user_id]);

  // Fetch connection status
  useEffect(() => {
    if (!isAuthenticated || !user_id) return;
    connectionsAPI.getStatus(user_id)
      .then((res) => setConnectionStatus(res.data))
      .catch(() => setConnectionStatus(null));
  }, [user_id, isAuthenticated]);

  // Fetch tab data
  const fetchPosts = useCallback(async () => {
    if (activeTab !== 'posts') return;
    setPostsLoading(true);
    try {
      const res = await postsAPI.getUserPosts(user_id, { page: 1, page_size: 10 });
      setPosts(res.data.items || res.data || []);
    } catch {
      setPosts([]);
    } finally {
      setPostsLoading(false);
    }
  }, [user_id, activeTab]);

  const fetchEndorsements = useCallback(async () => {
    if (activeTab !== 'endorsements') return;
    setEndorsementsLoading(true);
    try {
      const res = await endorsementsAPI.getUserEndorsements(user_id);
      setEndorsements(res.data.items || res.data || []);
    } catch {
      setEndorsements([]);
    } finally {
      setEndorsementsLoading(false);
    }
  }, [user_id, activeTab]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
    fetchEndorsements();
  }, [fetchEndorsements]);

  const handleConnect = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    setActionLoading(true);
    try {
      await connectionsAPI.sendRequest({ recipient_id: user_id });
      setConnectionStatus({ status: 'pending' });
      toast.success('Connection request sent!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to send request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMessage = () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    navigate(`/seeker/messages?user=${user_id}`);
  };

  if (loading) return <PageLoader />;

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <EmptyState icon={User} title={error || "Profile not found"} description="This profile may not exist or has been removed." />
      </div>
    );
  }

  const isOwnProfile = isAuthenticated && String(profile.id || profile.user_id) === String(localStorage.getItem('userId'));
  const user = profile.user || profile;
  const userProfile = profile.profile || profile;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Cover Banner */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-6">
        <div className="h-36 sm:h-48 bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 relative">
          {userProfile.cover_image && (
            <img src={userProfile.cover_image} alt="" className="w-full h-full object-cover" />
          )}
        </div>

        {/* Profile Card */}
        <div className="px-6 pb-6 relative">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-16">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {userProfile.avatar || user.avatar ? (
                <img
                  src={userProfile.avatar || user.avatar}
                  alt=""
                  className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-white object-cover shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-white bg-emerald-100 flex items-center justify-center shadow-lg">
                  <User className="w-12 h-12 sm:w-16 sm:h-16 text-emerald-600" />
                </div>
              )}
            </div>

            {/* Name & Info */}
            <div className="flex-1 min-w-0 pt-2 sm:pb-1">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {userProfile.full_name || user.full_name || user.name || 'User'}
                  </h1>
                  {userProfile.headline && (
                    <p className="text-gray-600 mt-0.5">{userProfile.headline}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
                    {userProfile.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {userProfile.location}
                      </span>
                    )}
                    {userProfile.company && (
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        {userProfile.company}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {userProfile.connections_count || 0} connections
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {isOwnProfile ? (
                    <Link to="/seeker/profile">
                      <Button variant="outline" size="sm">
                        <PenLine className="w-4 h-4 mr-1" /> Edit Profile
                      </Button>
                    </Link>
                  ) : (
                    <>
                      {connectionStatus?.status === 'accepted' ? (
                        <Button variant="outline" size="sm" disabled>
                          <UserCheck className="w-4 h-4 mr-1" /> Connected
                        </Button>
                      ) : connectionStatus?.status === 'pending' ? (
                        <Button variant="outline" size="sm" disabled>
                          <Clock className="w-4 h-4 mr-1" /> Pending
                        </Button>
                      ) : (
                        <Button size="sm" onClick={handleConnect} loading={actionLoading}>
                          <UserPlus className="w-4 h-4 mr-1" /> Connect
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={handleMessage}>
                        <MessageCircle className="w-4 h-4 mr-1" /> Message
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" size="sm">
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 mb-6">
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === key
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="space-y-4">
        {/* Posts Tab */}
        {activeTab === 'posts' && (
          postsLoading ? (
            <div className="text-center py-12">
              <div className="w-6 h-6 animate-spin rounded-full border-2 border-gray-200 border-t-emerald-600 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Loading posts...</p>
            </div>
          ) : posts.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">No posts yet</p>
                <p className="text-sm text-gray-400 mt-1">When this user creates posts, they'll appear here</p>
              </CardContent>
            </Card>
          ) : (
            posts.map((post) => (
              <Card key={post.id} className="hover:shadow-sm transition-shadow">
                <CardContent>
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">
                        {userProfile.full_name || user.full_name || user.name || 'User'}
                      </p>
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatRelativeDate(post.created_at)}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap mb-4">{post.content}</p>
                  <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
                    <span className="flex items-center gap-1.5 text-sm text-gray-500">
                      <Heart className="w-4 h-4" />
                      {post.likes_count || 0}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-gray-500">
                      <MessageCircle className="w-4 h-4" />
                      {post.comments_count || 0}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))
          )
        )}

        {/* About Tab */}
        {activeTab === 'about' && (
          <div className="space-y-4">
            {/* Summary */}
            {userProfile.summary && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <User className="w-4 h-4 text-emerald-600" />
                    About
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                    {userProfile.summary}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Experience */}
            {userProfile.experience && userProfile.experience.length > 0 && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-emerald-600" />
                    Experience
                  </h3>
                  <div className="space-y-4">
                    {userProfile.experience.map((exp, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <Building2 className="w-5 h-5 text-gray-500" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{exp.title || exp.position}</p>
                          <p className="text-sm text-gray-600">{exp.company}</p>
                          <p className="text-xs text-gray-400">
                            {exp.start_date && formatDate(exp.start_date)} - {exp.end_date ? formatDate(exp.end_date) : 'Present'}
                          </p>
                          {exp.description && (
                            <p className="text-sm text-gray-500 mt-1">{exp.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Education */}
            {userProfile.education && userProfile.education.length > 0 && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    Education
                  </h3>
                  <div className="space-y-4">
                    {userProfile.education.map((edu, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <GraduationCap className="w-5 h-5 text-gray-500" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{edu.school || edu.institution}</p>
                          <p className="text-sm text-gray-600">{edu.degree}{edu.field ? ` in ${edu.field}` : ''}</p>
                          <p className="text-xs text-gray-400">
                            {edu.start_year}{edu.end_year ? ` - ${edu.end_year}` : ''}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Skills */}
            {userProfile.skills && userProfile.skills.length > 0 && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-600" />
                    Skills
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(Array.isArray(userProfile.skills) ? userProfile.skills : userProfile.skills.split(',')).map((skill, i) => (
                      <Badge key={i} variant="success" className="text-sm">
                        {typeof skill === 'string' ? skill.trim() : skill.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Links */}
            {(userProfile.website || userProfile.linkedin || userProfile.github) && (
              <Card>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-emerald-600" />
                    Links
                  </h3>
                  <div className="space-y-2">
                    {userProfile.website && (
                      <a href={userProfile.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-emerald-600 hover:text-emerald-700 transition-colors">
                        <Globe className="w-4 h-4" /> {userProfile.website}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {userProfile.linkedin && (
                      <a href={userProfile.linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-emerald-600 hover:text-emerald-700 transition-colors">
                        <LinkIcon className="w-4 h-4" /> LinkedIn Profile
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {userProfile.github && (
                      <a href={userProfile.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-emerald-600 hover:text-emerald-700 transition-colors">
                        <LinkIcon className="w-4 h-4" /> GitHub Profile
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Empty About */}
            {!userProfile.summary && (!userProfile.experience || userProfile.experience.length === 0) && (!userProfile.education || userProfile.education.length === 0) && (!userProfile.skills || userProfile.skills.length === 0) && (
              <Card>
                <CardContent className="text-center py-12">
                  <User className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 font-medium">No profile details yet</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Activity Tab */}
        {activeTab === 'activity' && (
          <Card>
            <CardContent className="text-center py-12">
              <Clock className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">Recent Activity</p>
              <p className="text-sm text-gray-400 mt-1">Activity will appear here as this user engages with the platform</p>
            </CardContent>
          </Card>
        )}

        {/* Endorsements Tab */}
        {activeTab === 'endorsements' && (
          endorsementsLoading ? (
            <div className="text-center py-12">
              <div className="w-6 h-6 animate-spin rounded-full border-2 border-gray-200 border-t-emerald-600 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Loading endorsements...</p>
            </div>
          ) : endorsements.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <Award className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">No endorsements yet</p>
                <p className="text-sm text-gray-400 mt-1">Endorsed skills will appear here</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent>
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-600" />
                  Endorsed Skills
                </h3>
                <div className="space-y-3">
                  {endorsements.map((endo, i) => (
                    <div key={endo.id || i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                          <ThumbsUp className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{endo.skill || endo.skill_name}</p>
                          <p className="text-xs text-gray-400">
                            Endorsed by {endo.endorser?.full_name || endo.endorser?.name || 'someone'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="success">{endo.count || 1}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
