import { useState, useEffect, useCallback, useRef } from 'react';
import { postsAPI } from '../../api/posts';
import useCurrentUser from '../../hooks/useCurrentUser';
import CreatePostBox from '../../components/feed/CreatePostBox';
import PostCard from '../../components/feed/PostCard';
import EmptyState from '../../components/ui/EmptyState';
import { Rss, Loader2 } from 'lucide-react';

const PAGE_SIZE = 10;

/* ---------- Skeleton card for loading state ---------- */
function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm animate-pulse">
      <div className="px-4 pt-4 pb-2 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-gray-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-200 rounded w-1/3" />
            <div className="h-3 bg-gray-100 rounded w-1/4" />
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-5 pb-4 space-y-2">
        <div className="h-3 bg-gray-100 rounded w-full" />
        <div className="h-3 bg-gray-100 rounded w-5/6" />
        <div className="h-3 bg-gray-100 rounded w-2/3" />
      </div>
      <div className="border-t border-gray-100 flex divide-x divide-gray-100">
        <div className="flex-1 py-3" />
        <div className="flex-1 py-3" />
        <div className="flex-1 py-3" />
      </div>
    </div>
  );
}

export default function FeedPage() {
  const { user, loading: userLoading } = useCurrentUser();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  const sentinelRef = useRef(null);

  const currentUserId = user?.id || user?.user_id || null;

  /* ---------- Fetch feed ---------- */
  const fetchFeed = useCallback(async (pageNum = 1, append = false) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const res = await postsAPI.getFeed({ page: pageNum, page_size: PAGE_SIZE });
      const items = res.data.items || res.data.posts || res.data.data || [];
      const total = res.data.total || 0;

      if (append) {
        setPosts((prev) => [...prev, ...items]);
      } else {
        setPosts(items);
      }
      setHasMore(items.length >= PAGE_SIZE && (append ? posts.length + items.length : items.length) < total || items.length >= PAGE_SIZE);
    } catch (err) {
      console.error('Failed to load feed:', err);
      setError('Failed to load feed. Please try again.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed(1);
  }, [fetchFeed]);

  /* ---------- Infinite scroll via IntersectionObserver ---------- */
  useEffect(() => {
    if (!sentinelRef.current || loading || loadingMore || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          const nextPage = page + 1;
          setPage(nextPage);
          fetchFeed(nextPage, true);
        }
      },
      { rootMargin: '400px' }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, fetchFeed]);

  /* ---------- Handlers ---------- */
  const handlePostCreated = (newPost) => {
    setPosts((prev) => [newPost, ...prev]);
  };

  const handlePostDeleted = (postId, updatedPost) => {
    if (updatedPost) {
      // Post was edited — update in place
      setPosts((prev) =>
        prev.map((p) => (p.id === updatedPost.id ? { ...p, ...updatedPost } : p))
      );
    } else if (postId) {
      // Post was deleted — remove
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    }
  };

  /* ---------- Render ---------- */
  // Initial loading
  if (loading && posts.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        {/* Skeleton create box */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm animate-pulse p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-200" />
            <div className="h-10 bg-gray-100 rounded-full flex-1" />
          </div>
        </div>
        {[1, 2, 3].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  // Error state
  if (error && posts.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <EmptyState
          icon={Rss}
          title="Could not load feed"
          description={error}
          action={
            <button
              onClick={() => fetchFeed(1)}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  // Empty state
  if (!loading && posts.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {!userLoading && <CreatePostBox currentUser={user} onPostCreated={handlePostCreated} />}
        <div className="mt-6">
          <EmptyState
            icon={Rss}
            title="Your feed is empty"
            description="Start by creating a post or connect with others to see their posts here."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-4">
      {/* Create post box */}
      {!userLoading && <CreatePostBox currentUser={user} onPostCreated={handlePostCreated} />}

      {/* Posts feed */}
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          currentUserId={currentUserId}
          onPostDeleted={handlePostDeleted}
        />
      ))}

      {/* Load more sentinel */}
      {hasMore && (
        <div ref={sentinelRef} className="flex items-center justify-center py-6">
          {loadingMore && (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              Loading more posts…
            </div>
          )}
        </div>
      )}

      {/* End of feed indicator */}
      {!hasMore && posts.length > 0 && (
        <p className="text-center text-sm text-gray-400 py-6">You&apos;re all caught up!</p>
      )}
    </div>
  );
}
