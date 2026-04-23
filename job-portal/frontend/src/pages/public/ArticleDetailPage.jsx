import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { articlesAPI } from '../../api/articles';
import { postsAPI } from '../../api/posts';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import useAuthStore from '../../store/authStore';
import {
  ArrowLeft, Heart, MessageCircle, Share2, Clock, User,
  BookOpen, Send, Eye, Tag, PenLine, Trash2, Bookmark,
  ThumbsUp, Calendar
} from 'lucide-react';
import { formatRelativeDate, formatDate } from '../../utils/formatters';
import { toast } from 'sonner';

function estimateReadTime(content) {
  if (!content) return '1 min read';
  const text = content.replace(/<[^>]*>/g, '');
  const words = text.split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

export default function ArticleDetailPage() {
  const { article_id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, userRole } = useAuthStore();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [liking, setLiking] = useState(false);
  const [relatedArticles, setRelatedArticles] = useState([]);
  const [bookmarked, setBookmarked] = useState(false);

  // Comments state
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    articlesAPI.getArticle(article_id)
      .then((res) => setArticle(res.data))
      .catch((err) => {
        setError('Failed to load article');
        console.error(err);
      })
      .finally(() => setLoading(false));
  }, [article_id]);

  useEffect(() => {
    articlesAPI.getArticles({ page: 1, page_size: 4 })
      .then((res) => {
        const items = res.data.items || res.data || [];
        setRelatedArticles(items.filter((a) => String(a.id) !== String(article_id)));
      })
      .catch(() => {});
  }, [article_id]);

  useEffect(() => {
    if (!article_id) return;
    setCommentsLoading(true);
    postsAPI.getComments(article_id)
      .then((res) => setComments(res.data.items || res.data || []))
      .catch(() => setComments([]))
      .finally(() => setCommentsLoading(false));
  }, [article_id]);

  const handleLike = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    setLiking(true);
    try {
      await articlesAPI.toggleLike(article_id);
      setArticle((prev) => ({
        ...prev,
        is_liked: !prev.is_liked,
        likes_count: (prev.likes_count || 0) + (prev.is_liked ? -1 : 1),
      }));
      toast.success(article?.is_liked ? 'Like removed' : 'Article liked!');
    } catch {
      toast.error('Failed to toggle like');
    } finally {
      setLiking(false);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!isAuthenticated) { navigate('/login'); return; }
    setSubmittingComment(true);
    try {
      const res = await postsAPI.addComment(article_id, { content: commentText });
      setComments((prev) => [res.data, ...prev]);
      setCommentText('');
      toast.success('Comment added!');
    } catch {
      toast.error('Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this article?')) return;
    try {
      await articlesAPI.deleteArticle(article_id);
      toast.success('Article deleted');
      navigate('/articles');
    } catch {
      toast.error('Failed to delete article');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied to clipboard!');
    } catch {
      toast.error('Failed to copy link');
    }
  };

  if (loading) return <PageLoader />;

  if (error || !article) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <EmptyState
          icon={BookOpen}
          title={error || "Article not found"}
          description="This article may have been removed or doesn't exist."
        />
        <Link to="/articles">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Articles
          </Button>
        </Link>
      </div>
    );
  }

  const isAuthor = isAuthenticated && article.author?.id === parseInt(localStorage.getItem('userId'));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/articles"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-emerald-600 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Articles
      </Link>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <article className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {/* Cover Image */}
            {article.cover_image && (
              <div className="h-64 sm:h-80 w-full overflow-hidden">
                <img src={article.cover_image} alt="" className="w-full h-full object-cover" />
              </div>
            )}

            <div className="p-6 lg:p-8">
              {/* Tags */}
              {article.tags && article.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {(Array.isArray(article.tags) ? article.tags : article.tags.split(',')).map((t) => (
                    <Badge key={t.trim()} variant="success">{t.trim()}</Badge>
                  ))}
                </div>
              )}

              {/* Title */}
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 mb-4">{article.title}</h1>

              {/* Author & Meta */}
              <div className="flex items-center justify-between flex-wrap gap-4 mb-6 pb-6 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <Link to={`/profile/${article.author?.id}`}>
                    {article.author?.avatar ? (
                      <img src={article.author.avatar} alt="" className="w-12 h-12 rounded-full object-cover ring-2 ring-gray-100" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center ring-2 ring-emerald-50">
                        <User className="w-6 h-6 text-emerald-600" />
                      </div>
                    )}
                  </Link>
                  <div>
                    <Link to={`/profile/${article.author?.id}`} className="font-semibold text-gray-900 hover:text-emerald-600 transition-colors">
                      {article.author?.full_name || article.author?.name || 'Author'}
                    </Link>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      {article.author?.headline && <span>{article.author.headline}</span>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                      {article.created_at && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(article.created_at)}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {estimateReadTime(article.content)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {isAuthor && (
                    <>
                      <Link to={`/articles/${article.id}/edit`}>
                        <Button variant="ghost" size="sm">
                          <PenLine className="w-4 h-4" />
                        </Button>
                      </Link>
                      <Button variant="ghost" size="sm" onClick={handleDelete}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </>
                  )}
                  <button
                    onClick={handleLike}
                    disabled={liking}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      article.is_liked
                        ? 'bg-red-50 text-red-600 hover:bg-red-100 ring-1 ring-red-200'
                        : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${article.is_liked ? 'fill-red-500' : ''}`} />
                    {article.likes_count || 0}
                  </button>
                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                  <button
                    onClick={() => setBookmarked(!bookmarked)}
                    className={`inline-flex items-center p-2 rounded-lg transition-colors ${
                      bookmarked ? 'text-amber-600 bg-amber-50' : 'text-gray-400 hover:bg-gray-100'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-amber-500' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Content */}
              <div
                className="prose prose-sm max-w-none text-gray-700 leading-relaxed prose-headings:text-gray-900 prose-a:text-emerald-600 prose-strong:text-gray-900"
                dangerouslySetInnerHTML={{ __html: article.content || '' }}
              />

              {/* Post-reading actions */}
              <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button
                    onClick={handleLike}
                    disabled={liking}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      article.is_liked
                        ? 'bg-red-50 text-red-600 hover:bg-red-100'
                        : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <ThumbsUp className={`w-4 h-4 ${article.is_liked ? 'fill-red-500' : ''}`} />
                    {article.is_liked ? 'Liked' : 'Like this article'}
                  </button>
                </div>
                <span className="text-sm text-gray-400">
                  {article.likes_count || 0} {article.likes_count === 1 ? 'like' : 'likes'}
                </span>
              </div>

              {/* Comments Section */}
              <div className="mt-10 pt-6 border-t border-gray-100">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-emerald-600" />
                  Comments ({comments.length})
                </h2>

                {/* Comment Input */}
                {isAuthenticated ? (
                  <form onSubmit={handleComment} className="mb-6">
                    <div className="flex gap-3">
                      <textarea
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Share your thoughts on this article..."
                        rows={3}
                        className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={submittingComment || !commentText.trim()}
                        loading={submittingComment}
                        className="self-end"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="mb-6 p-4 bg-gray-50 rounded-xl text-center">
                    <p className="text-sm text-gray-500">
                      <Link to="/login" className="text-emerald-600 hover:underline font-medium">Sign in</Link> to leave a comment
                    </p>
                  </div>
                )}

                {/* Comments List */}
                {commentsLoading ? (
                  <div className="text-center py-6 text-sm text-gray-400">
                    <div className="w-6 h-6 animate-spin rounded-full border-2 border-gray-200 border-t-emerald-600 mx-auto mb-2" />
                    Loading comments...
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageCircle className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-400">No comments yet. Be the first to share your thoughts!</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex gap-3 p-3 bg-gray-50 rounded-xl">
                        <Link to={`/profile/${comment.author?.id}`} className="flex-shrink-0">
                          {comment.author?.avatar ? (
                            <img src={comment.author.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center">
                              <User className="w-4 h-4 text-emerald-600" />
                            </div>
                          )}
                        </Link>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Link to={`/profile/${comment.author?.id}`} className="text-sm font-semibold text-gray-900 hover:text-emerald-600">
                              {comment.author?.full_name || comment.author?.name || 'User'}
                            </Link>
                            <span className="text-xs text-gray-400">{formatRelativeDate(comment.created_at)}</span>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">{comment.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </article>
        </div>

        {/* Sidebar - Related Articles */}
        <div className="lg:w-80 flex-shrink-0 space-y-6">
          <Card>
            <CardContent>
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Related Articles
              </h3>
              {relatedArticles.length === 0 ? (
                <p className="text-sm text-gray-400">No related articles found</p>
              ) : (
                <div className="space-y-4">
                  {relatedArticles.slice(0, 4).map((a) => (
                    <Link key={a.id} to={`/articles/${a.id}`} className="block group">
                      <div className="flex gap-3">
                        <div className="h-14 w-14 rounded-lg bg-gradient-to-br from-emerald-50 to-teal-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {a.cover_image ? (
                            <img src={a.cover_image} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <BookOpen className="w-5 h-5 text-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-medium text-gray-900 group-hover:text-emerald-600 transition-colors line-clamp-2">
                            {a.title}
                          </h4>
                          <p className="text-xs text-gray-400 mt-1">
                            {a.author?.full_name || a.author?.name || 'Author'}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tags sidebar */}
          {article.tags && article.tags.length > 0 && (
            <Card>
              <CardContent>
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-600" />
                  Article Tags
                </h3>
                <div className="flex flex-wrap gap-2">
                  {(Array.isArray(article.tags) ? article.tags : article.tags.split(',')).map((t) => (
                    <Link
                      key={t.trim()}
                      to={`/articles?tag=${encodeURIComponent(t.trim())}`}
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors"
                    >
                      {t.trim()}
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
