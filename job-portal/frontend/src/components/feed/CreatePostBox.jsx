import { useState, useRef, useEffect } from 'react';
import { postsAPI } from '../../api/posts';
import { getInitials } from '../../utils/formatters';
import {
  Image as ImageIcon,
  FileText,
  Type,
  X,
  Loader2,
  Send,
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

const POST_TYPES = [
  { value: 'TEXT', label: 'Text', icon: Type },
  { value: 'IMAGE', label: 'Image', icon: ImageIcon },
  { value: 'ARTICLE', label: 'Article', icon: FileText },
];

export default function CreatePostBox({ currentUser, onPostCreated }) {
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [postType, setPostType] = useState('TEXT');
  const [imageUrl, setImageUrl] = useState('');
  const [articleUrl, setArticleUrl] = useState('');
  const [articleTitle, setArticleTitle] = useState('');
  const [articleDescription, setArticleDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef(null);
  const boxRef = useRef(null);

  const userName = currentUser?.name || currentUser?.full_name || 'You';

  // Auto-focus textarea on expand
  useEffect(() => {
    if (expanded && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [expanded]);

  // Close on outside click
  useEffect(() => {
    if (!expanded) return;
    function handleClick(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        handleCancel();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [expanded]);

  const handleCancel = () => {
    setExpanded(false);
    setContent('');
    setPostType('TEXT');
    setImageUrl('');
    setArticleUrl('');
    setArticleTitle('');
    setArticleDescription('');
  };

  const handleSubmit = async () => {
    const trimmed = content.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const payload = { content: trimmed, post_type: postType };

      if (postType === 'IMAGE' && imageUrl.trim()) {
        payload.image_url = imageUrl.trim();
      }

      if (postType === 'ARTICLE') {
        payload.metadata = {};
        if (articleUrl.trim()) payload.metadata.url = articleUrl.trim();
        if (articleTitle.trim()) payload.metadata.title = articleTitle.trim();
        if (articleDescription.trim()) payload.metadata.description = articleDescription.trim();
        if (imageUrl.trim()) payload.metadata.image_url = imageUrl.trim();
      }

      const res = await postsAPI.createPost(payload);
      const newPost = res.data.post || res.data;
      toast.success('Post published!');
      handleCancel();
      onPostCreated?.(newPost);
    } catch (err) {
      toast.error('Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = content.trim().length > 0 && !submitting;

  return (
    <div ref={boxRef} className="bg-white rounded-xl border border-gray-200 shadow-sm">
      {/* Collapsed state: avatar + "Start a post" trigger */}
      {!expanded ? (
        <div
          className="flex items-center gap-3 px-4 py-3.5 sm:px-5 cursor-pointer hover:bg-gray-50/50 rounded-xl transition-colors"
          onClick={() => setExpanded(true)}
        >
          <div
            className={`flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br ${getGradient(userName)} flex items-center justify-center text-white text-sm font-semibold`}
          >
            {getInitials(userName)}
          </div>
          <span className="flex-1 text-sm text-gray-500 border border-gray-200 rounded-full px-4 py-2.5 hover:bg-gray-50 transition-colors">
            Start a post…
          </span>
        </div>
      ) : (
        /* Expanded composer */
        <div className="p-4 sm:p-5">
          {/* Header row */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br ${getGradient(userName)} flex items-center justify-center text-white text-sm font-semibold`}
              >
                {getInitials(userName)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{userName}</p>
                <p className="text-xs text-gray-500">Creating a post</p>
              </div>
            </div>
            <button
              onClick={handleCancel}
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Text area */}
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What do you want to talk about?"
            rows={4}
            className="w-full resize-none border-0 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0 leading-relaxed"
          />

          {/* Post type selector */}
          <div className="flex items-center gap-1 mt-2 mb-3 border-t border-gray-100 pt-3">
            <span className="text-xs text-gray-400 mr-2">Type:</span>
            {POST_TYPES.map((pt) => {
              const Icon = pt.icon;
              const active = postType === pt.value;
              return (
                <button
                  key={pt.value}
                  onClick={() => setPostType(pt.value)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {pt.label}
                </button>
              );
            })}
          </div>

          {/* Conditional fields */}
          {postType === 'IMAGE' && (
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-600 mb-1">Image URL</label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
              />
              {imageUrl.trim() && (
                <img
                  src={imageUrl.trim()}
                  alt="Preview"
                  className="mt-2 rounded-lg max-h-48 w-full object-cover"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              )}
            </div>
          )}

          {postType === 'ARTICLE' && (
            <div className="space-y-2.5 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Article URL</label>
                <input
                  type="url"
                  value={articleUrl}
                  onChange={(e) => setArticleUrl(e.target.value)}
                  placeholder="https://example.com/article"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Title</label>
                <input
                  type="text"
                  value={articleTitle}
                  onChange={(e) => setArticleTitle(e.target.value)}
                  placeholder="Article title"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                <textarea
                  value={articleDescription}
                  onChange={(e) => setArticleDescription(e.target.value)}
                  placeholder="Brief description of the article"
                  rows={2}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Cover Image URL (optional)</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/cover.jpg"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
            </div>
          )}

          {/* Submit row */}
          <div className="flex items-center justify-between border-t border-gray-100 pt-3">
            <span className="text-xs text-gray-400">{content.trim().length} characters</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Post
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
