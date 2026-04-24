import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { articlesAPI } from '../../api/articles';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import useAuthStore from '../../store/authStore';
import {
  BookOpen, Heart, Clock, User, Tag, Plus, Search,
  Filter, ChevronDown, X, Eye, PenLine, Calendar
} from 'lucide-react';
import { formatRelativeDate, formatDate } from '../../utils/formatters';
import useDebounce from '../../hooks/useDebounce';

const TAG_OPTIONS = [
  'Technology', 'Career', 'Leadership', 'Productivity',
  'Remote Work', 'AI & ML', 'Startups', 'Marketing',
  'Design', 'Engineering', 'Finance', 'Health',
];

function estimateReadTime(content) {
  if (!content) return '1 min read';
  const words = content.split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function stripHtml(html) {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '');
}

export default function ArticlesPage() {
  const { isAuthenticated, userRole } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tagFilterOpen, setTagFilterOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const tag = searchParams.get('tag') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const debouncedQ = useDebounce(q, 300);

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, page_size: 12 };
      if (debouncedQ) params.q = debouncedQ;
      if (tag) params.tag = tag;
      const res = await articlesAPI.getArticles(params);
      setArticles(res.data.items || res.data || []);
      setTotal(res.data.total || 0);
      setPages(res.data.pages || res.data.total_pages || 1);
    } catch (err) {
      console.error('Failed to fetch articles:', err);
      setError('Failed to load articles. Please try again.');
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, tag, page]);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const activeTagFilters = tag ? tag.split(',').filter(Boolean) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-emerald-600" />
            Articles
          </h1>
          <p className="text-gray-500 mt-1">Insights, stories, and advice from professionals</p>
        </div>
        {isAuthenticated && userRole === 'JOB_SEEKER' && (
          <Link to="/articles/write">
            <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-700 transition-colors shadow-sm">
              <PenLine className="w-4 h-4" />
              Write Article
            </button>
          </Link>
        )}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Search articles..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
          />
          {q && (
            <button
              onClick={() => updateParam('q', '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => setTagFilterOpen(!tagFilterOpen)}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors bg-white"
          >
            <Tag className="w-4 h-4" />
            Tags
            {activeTagFilters.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-xs rounded-full font-semibold">
                {activeTagFilters.length}
              </span>
            )}
            <ChevronDown className={`w-4 h-4 transition-transform ${tagFilterOpen ? 'rotate-180' : ''}`} />
          </button>
          {tagFilterOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setTagFilterOpen(false)} />
              <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-lg z-20 p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-700">Filter by tag</span>
                  {activeTagFilters.length > 0 && (
                    <button
                      onClick={() => updateParam('tag', '')}
                      className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                    >
                      Clear all
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {TAG_OPTIONS.map((t) => {
                    const isActive = activeTagFilters.includes(t);
                    return (
                      <button
                        key={t}
                        onClick={() => {
                          const newTags = isActive
                            ? activeTagFilters.filter((x) => x !== t)
                            : [...activeTagFilters, t];
                          updateParam('tag', newTags.join(','));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-emerald-50 hover:text-emerald-700'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Active Tag Filters */}
      {activeTagFilters.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {activeTagFilters.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium"
            >
              <Tag className="w-3.5 h-3.5" />
              {t}
              <button onClick={() => {
                const newTags = activeTagFilters.filter((x) => x !== t);
                updateParam('tag', newTags.join(',') || '');
              }} className="ml-0.5 hover:text-emerald-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <PageLoader />
      ) : error ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-8 h-8 text-red-400" />
          </div>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={fetchArticles}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      ) : articles.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No articles found"
          description={q || tag ? "Try adjusting your search or filter criteria" : "Be the first to share your insights!"}
          action={
            !q && !tag && isAuthenticated && userRole === 'JOB_SEEKER' ? (
              <Link to="/articles/write">
                <button className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700">
                  <Plus className="w-4 h-4" /> Write Article
                </button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">
            <span className="font-semibold text-gray-900">{total}</span> article{total !== 1 ? 's' : ''} found
          </p>

          {/* Article Grid */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <Link key={article.id} to={`/articles/${article.id}`} className="group">
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg hover:border-emerald-200 transition-all group h-full flex flex-col">
                  {/* Cover Image */}
                  <div className="h-44 bg-gradient-to-br from-emerald-50 to-teal-50 relative overflow-hidden">
                    {article.cover_image ? (
                      <img
                        src={article.cover_image}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BookOpen className="w-12 h-12 text-emerald-300" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-5 flex-1 flex flex-col">
                    {/* Tags */}
                    {article.tags && article.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {(Array.isArray(article.tags) ? article.tags : article.tags.split(',')).slice(0, 3).map((t) => (
                          <Badge key={t.trim()} variant="success" className="text-[10px]">{t.trim()}</Badge>
                        ))}
                        {(Array.isArray(article.tags) ? article.tags : article.tags.split(',')).length > 3 && (
                          <Badge variant="default" className="text-[10px]">
                            +{(Array.isArray(article.tags) ? article.tags : article.tags.split(',')).length - 3}
                          </Badge>
                        )}
                      </div>
                    )}

                    <h3 className="text-base font-semibold text-gray-900 group-hover:text-emerald-600 transition-colors line-clamp-2 mb-2">
                      {article.title}
                    </h3>

                    <p className="text-sm text-gray-500 line-clamp-2 mb-4 flex-1">
                      {stripHtml(article.content).slice(0, 150)}
                    </p>

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                      <div className="flex items-center gap-2">
                        {article.author?.avatar ? (
                          <img src={article.author.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center">
                            <User className="w-3.5 h-3.5 text-emerald-600" />
                          </div>
                        )}
                        <span className="text-xs text-gray-600 font-medium truncate max-w-[100px]">
                          {article.author?.full_name || article.author?.name || 'Author'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {article.created_at ? formatDate(article.created_at) : ''}
                        </span>
                        {article.likes_count !== undefined && (
                          <span className="flex items-center gap-1">
                            <Heart className="w-3 h-3" />
                            {article.likes_count}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {estimateReadTime(article.content)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <Pagination page={page} pages={pages} onPageChange={(p) => updateParam('page', p.toString())} />
        </>
      )}
    </div>
  );
}
