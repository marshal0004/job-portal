import { useState, useEffect, useCallback, useRef } from 'react';
import { postsAPI } from '../../api/posts';
import { formatRelativeDate, getInitials } from '../../utils/formatters';
import { Send, Loader2, ChevronDown } from 'lucide-react';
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

function CommentItem({ comment }) {
  const authorName = comment.author_name || comment.user_name || 'Anonymous';
  const authorHeadline = comment.author_headline || comment.user_headline || '';

  return (
    <div className="flex gap-3 py-3">
      <div
        className={`flex-shrink-0 w-9 h-9 rounded-full bg-gradient-to-br ${getGradient(authorName)} flex items-center justify-center text-white text-xs font-semibold`}
      >
        {getInitials(authorName)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="bg-gray-50 rounded-xl px-3.5 py-2.5">
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-sm font-semibold text-gray-900">{authorName}</span>
          </div>
          {authorHeadline && (
            <p className="text-xs text-gray-500 mb-1">{authorHeadline}</p>
          )}
          <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{comment.content}</p>
        </div>
        <div className="flex items-center gap-3 mt-1 px-1">
          <span className="text-xs text-gray-400">{formatRelativeDate(comment.created_at)}</span>
        </div>
      </div>
    </div>
  );
}

export default function CommentSection({ postId, commentCount: initialCount }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalComments, setTotalComments] = useState(initialCount || 0);
  const [loaded, setLoaded] = useState(false);
  const inputRef = useRef(null);

  const fetchComments = useCallback(async (pageNum = 1, append = false) => {
    setLoading(true);
    try {
      const res = await postsAPI.getComments(postId, { page: pageNum, page_size: 10 });
      const items = res.data.items || res.data.comments || [];
      const total = res.data.total || items.length;
      setTotalComments(total);
      setHasMore(items.length < total);
      if (append) {
        setComments((prev) => [...prev, ...items]);
      } else {
        setComments(items);
      }
      setLoaded(true);
    } catch (err) {
      console.error('Failed to load comments:', err);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    fetchComments(1);
  }, [fetchComments]);

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchComments(nextPage, true);
  };

  const handleAddComment = async () => {
    const text = replyText.trim();
    if (!text) return;
    setSending(true);
    try {
      const res = await postsAPI.addComment(postId, { content: text });
      const newComment = res.data.comment || res.data;
      setComments((prev) => [newComment, ...prev]);
      setTotalComments((prev) => prev + 1);
      setReplyText('');
      toast.success('Comment added');
    } catch (err) {
      toast.error('Failed to add comment');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAddComment();
    }
  };

  return (
    <div className="border-t border-gray-100 mt-1">
      {/* Comments list */}
      <div className="max-h-80 overflow-y-auto px-4">
        {loading && !loaded ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
          </div>
        ) : comments.length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">No comments yet. Be the first!</p>
        ) : (
          <div>
            {comments.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="flex justify-center py-2">
            <button
              onClick={handleLoadMore}
              disabled={loading}
              className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
            >
              <ChevronDown className="w-4 h-4" />
              {loading ? 'Loading...' : 'Load more comments'}
            </button>
          </div>
        )}
      </div>

      {/* Reply input */}
      <div className="flex items-start gap-2.5 px-4 py-3 border-t border-gray-50">
        <input
          ref={inputRef}
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add a comment..."
          className="flex-1 rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400 transition-colors"
          disabled={sending}
        />
        <button
          onClick={handleAddComment}
          disabled={!replyText.trim() || sending}
          className="flex-shrink-0 p-2 rounded-full text-blue-600 hover:bg-blue-50 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
          aria-label="Send comment"
        >
          {sending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </button>
      </div>
    </div>
  );
}
