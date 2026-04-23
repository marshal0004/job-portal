import { useState, useCallback } from 'react';
import { postsAPI } from '../../api/posts';
import { formatRelativeDate, getInitials } from '../../utils/formatters';
import CommentSection from './CommentSection';
import {
  Heart,
  MessageCircle,
  Share2,
  MoreHorizontal,
  ThumbsUp,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  Briefcase,
  Pencil,
  Trash2,
  Loader2,
  Repeat2,
} from 'lucide-react';
import { toast } from 'sonner';

const AVATAR_GRADIENTS = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-violet-500 to-purple-600',
  'from-cyan-500 to-blue-600',
];

function getGradient(name) {
  if (!name) return AVATAR_GRADIENTS[0];
  const idx = name.charCodeAt(0) % AVATAR_GRADIENTS.length;
  return AVATAR_GRADIENTS[idx];
}

/* ---------- Shared post (SHARE type) ---------- */
function SharedPostEmbed({ originalPost }) {
  if (!originalPost) return null;
  const authorName = originalPost.author_name || originalPost.user_name || 'Unknown';
  return (
    <div className="border border-gray-200 rounded-xl p-4 mt-3 bg-gray-50/60">
      <div className="flex items-center gap-2.5 mb-2">
        <div
          className={`w-9 h-9 rounded-full bg-gradient-to-br ${getGradient(authorName)} flex items-center justify-center text-white text-xs font-semibold`}
        >
          {getInitials(authorName)}
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{authorName}</p>
          {originalPost.author_headline && (
            <p className="text-xs text-gray-500">{originalPost.author_headline}</p>
          )}
        </div>
      </div>
      {originalPost.content && (
        <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">
          {originalPost.content}
        </p>
      )}
      {originalPost.image_url && (
        <img
          src={originalPost.image_url}
          alt="Shared post"
          className="mt-2 rounded-lg max-h-64 w-full object-cover"
        />
      )}
    </div>
  );
}

/* ---------- Job share post (JOB_SHARE type) ---------- */
function JobShareEmbed({ metadata }) {
  if (!metadata) return null;
  return (
    <div className="border border-gray-200 rounded-xl p-4 mt-3 bg-blue-50/40">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 p-2 bg-white rounded-lg border border-gray-200">
          <Briefcase className="w-5 h-5 text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900">{metadata.job_title || 'Job Opening'}</p>
          <p className="text-sm text-gray-600">{metadata.company || ''}</p>
          {metadata.location && (
            <p className="text-xs text-gray-500 mt-0.5">{metadata.location}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Article card (ARTICLE type) ---------- */
function ArticleEmbed({ metadata }) {
  if (!metadata) return null;
  return (
    <a
      href={metadata.url || metadata.article_url || '#'}
      target="_blank"
      rel="noopener noreferrer"
      className="block border border-gray-200 rounded-xl mt-3 overflow-hidden hover:bg-gray-50 transition-colors group"
    >
      {metadata.image_url && (
        <img
          src={metadata.image_url}
          alt={metadata.title || 'Article'}
          className="w-full h-40 object-cover"
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2">
            {metadata.title || 'Untitled Article'}
          </h4>
          <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
        </div>
        {metadata.description && (
          <p className="text-sm text-gray-600 mt-1 line-clamp-2">{metadata.description}</p>
        )}
        <p className="text-xs text-gray-400 mt-2 truncate">{metadata.url || metadata.article_url || ''}</p>
      </div>
    </a>
  );
}

/* ---------- Edit modal ---------- */
function EditModal({ post, onClose, onSaved }) {
  const [content, setContent] = useState(post.content || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      await postsAPI.updatePost(post.id, { content });
      toast.success('Post updated');
      onSaved({ ...post, content });
    } catch {
      toast.error('Failed to update post');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Edit Post</h3>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
        />
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!content.trim() || saving}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========== Main PostCard ========== */
export default function PostCard({ post, currentUserId, onPostDeleted }) {
  const [liked, setLiked] = useState(post.is_liked || post.liked || false);
  const [likeCount, setLikeCount] = useState(post.like_count || post.likes_count || 0);
  const [commentCount, setCommentCount] = useState(post.comment_count || post.comments_count || 0);
  const [shareCount, setShareCount] = useState(post.share_count || post.shares_count || 0);
  const [showComments, setShowComments] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);

  const isOwnPost = currentUserId && (post.author_id || post.user_id) === currentUserId;
  const authorName = post.author_name || post.user_name || 'Anonymous';
  const authorHeadline = post.author_headline || post.user_headline || '';
  const postType = (post.post_type || post.type || 'TEXT').toUpperCase();
  const metadata = post.metadata || {};

  /* --- Like --- */
  const handleLike = useCallback(async () => {
    if (likeLoading) return;
    setLikeLoading(true);
    // Optimistic update
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);
    try {
      await postsAPI.toggleLike(post.id);
    } catch {
      // Revert
      setLiked(prevLiked);
      setLikeCount(prevCount);
      toast.error('Failed to toggle like');
    } finally {
      setLikeLoading(false);
    }
  }, [liked, likeCount, likeLoading, post.id]);

  /* --- Delete --- */
  const handleDelete = async () => {
    setDeleting(true);
    try {
      await postsAPI.deletePost(post.id);
      toast.success('Post deleted');
      onPostDeleted?.(post.id);
    } catch {
      toast.error('Failed to delete post');
    } finally {
      setDeleting(false);
      setMenuOpen(false);
    }
  };

  /* --- Share --- */
  const handleShare = async () => {
    try {
      await postsAPI.sharePost(post.id, { content: '' });
      setShareCount((c) => c + 1);
      toast.success('Post shared!');
    } catch {
      toast.error('Failed to share post');
    }
  };

  return (
    <>
      <article className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
        {/* Header */}
        <div className="px-4 pt-4 pb-1 sm:px-5">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`flex-shrink-0 w-11 h-11 rounded-full bg-gradient-to-br ${getGradient(authorName)} flex items-center justify-center text-white text-sm font-semibold`}
              >
                {getInitials(authorName)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{authorName}</p>
                {authorHeadline && (
                  <p className="text-xs text-gray-500 truncate">{authorHeadline}</p>
                )}
                <p className="text-xs text-gray-400 mt-0.5">
                  {formatRelativeDate(post.created_at)}
                  {postType !== 'TEXT' && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-blue-500">
                      · {postType === 'IMAGE' && <ImageIcon className="w-3 h-3 inline" />}
                      {postType === 'ARTICLE' && <FileText className="w-3 h-3 inline" />}
                      {postType === 'SHARE' && <Repeat2 className="w-3 h-3 inline" />}
                      {postType === 'JOB_SHARE' && <Briefcase className="w-3 h-3 inline" />}
                      <span>{postType === 'JOB_SHARE' ? 'Job' : postType.charAt(0) + postType.slice(1).toLowerCase()}</span>
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Menu for own posts */}
            {isOwnPost && (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                  aria-label="More options"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 top-9 z-20 w-40 bg-white border border-gray-200 rounded-lg shadow-lg py-1">
                      <button
                        onClick={() => { setEditModal(true); setMenuOpen(false); }}
                        className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" /> Edit
                      </button>
                      <button
                        onClick={handleDelete}
                        disabled={deleting}
                        className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                      >
                        {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="px-4 sm:px-5 pb-2">
          {post.content && (
            <p className="text-sm text-gray-800 whitespace-pre-wrap break-words leading-relaxed mt-2">
              {post.content}
            </p>
          )}

          {/* Image */}
          {postType === 'IMAGE' && (post.image_url || metadata.image_url) && (
            <img
              src={post.image_url || metadata.image_url}
              alt="Post attachment"
              className="mt-3 rounded-xl w-full max-h-96 object-cover"
            />
          )}

          {/* Article */}
          {postType === 'ARTICLE' && <ArticleEmbed metadata={metadata} />}

          {/* Shared post */}
          {postType === 'SHARE' && <SharedPostEmbed originalPost={post.original_post || metadata} />}

          {/* Job share */}
          {postType === 'JOB_SHARE' && <JobShareEmbed metadata={metadata} />}
        </div>

        {/* Reaction summary */}
        {(likeCount > 0 || commentCount > 0 || shareCount > 0) && (
          <div className="px-4 sm:px-5 py-2 flex items-center justify-between text-xs text-gray-500 border-b border-gray-100">
            <div className="flex items-center gap-1">
              {likeCount > 0 && (
                <span className="flex items-center gap-0.5">
                  <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-600">
                    <ThumbsUp className="w-2.5 h-2.5 text-white" />
                  </span>
                  {likeCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {commentCount > 0 && <span>{commentCount} comment{commentCount !== 1 ? 's' : ''}</span>}
              {shareCount > 0 && <span>{shareCount} repost{shareCount !== 1 ? 's' : ''}</span>}
            </div>
          </div>
        )}

        {/* Action bar */}
        <div className="flex items-center border-t border-gray-100 divide-x divide-gray-100">
          <button
            onClick={handleLike}
            disabled={likeLoading}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium transition-colors hover:bg-gray-50 disabled:opacity-50 ${
              liked ? 'text-blue-600' : 'text-gray-500 hover:text-blue-600'
            }`}
          >
            {liked ? (
              <Heart className="w-5 h-5 fill-blue-600 text-blue-600" />
            ) : (
              <ThumbsUp className="w-5 h-5" />
            )}
            <span>{liked ? 'Liked' : 'Like'}</span>
            {likeCount > 0 && <span className="text-xs">({likeCount})</span>}
          </button>

          <button
            onClick={() => setShowComments(!showComments)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium text-gray-500 hover:text-blue-600 hover:bg-gray-50 transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Comment</span>
            {commentCount > 0 && <span className="text-xs">({commentCount})</span>}
          </button>

          <button
            onClick={handleShare}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium text-gray-500 hover:text-blue-600 hover:bg-gray-50 transition-colors"
          >
            <Share2 className="w-5 h-5" />
            <span>Repost</span>
            {shareCount > 0 && <span className="text-xs">({shareCount})</span>}
          </button>
        </div>

        {/* Comment section */}
        {showComments && (
          <CommentSection
            postId={post.id}
            commentCount={commentCount}
          />
        )}
      </article>

      {/* Edit modal */}
      {editModal && (
        <EditModal
          post={post}
          onClose={() => setEditModal(false)}
          onSaved={(updated) => {
            setEditModal(false);
            // Propagate update upward if needed
            onPostDeleted?.(null, updated);
          }}
        />
      )}
    </>
  );
}
