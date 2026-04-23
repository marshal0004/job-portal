import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reviewsAPI } from '../../api/reviews';
import { jobsAPI } from '../../api/jobs';
import useDebounce from '../../hooks/useDebounce';
import useAuthStore from '../../store/authStore';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import {
  Star, MessageSquare, ThumbsUp, ThumbsDown, Search, Building2,
  ChevronDown, PenLine, X, Send, StarOff, TrendingUp, Users,
  Filter, ArrowRight, Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatRelativeDate } from '../../utils/formatters';

/* ═══════════════════════════════════════════════════════════════════
   StarRating — Display-only star rating
   ═══════════════════════════════════════════════════════════════════ */

function StarRating({ rating = 0, size = 'sm', interactive = false, onChange }) {
  const [hovered, setHovered] = useState(0);
  const sizeClasses = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-6 h-6' };
  const s = sizeClasses[size] || sizeClasses.sm;

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = interactive ? (hovered || rating) >= star : rating >= star;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onChange?.(star)}
            onMouseEnter={() => interactive && setHovered(star)}
            onMouseLeave={() => interactive && setHovered(0)}
            className={`${interactive ? 'cursor-pointer' : 'cursor-default'} transition-transform ${interactive ? 'hover:scale-110' : ''}`}
          >
            <Star
              className={`${s} ${filled ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`}
            />
          </button>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   StarDistribution — horizontal bar chart for rating breakdown
   ═══════════════════════════════════════════════════════════════════ */

function StarDistribution({ distribution = {}, totalReviews = 0 }) {
  const counts = {
    5: distribution[5] || distribution['5'] || 0,
    4: distribution[4] || distribution['4'] || 0,
    3: distribution[3] || distribution['3'] || 0,
    2: distribution[2] || distribution['2'] || 0,
    1: distribution[1] || distribution['1'] || 0,
  };

  return (
    <div className="space-y-1.5">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = counts[star];
        const pct = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
        return (
          <div key={star} className="flex items-center gap-2 text-sm">
            <span className="w-3 text-gray-600 font-medium">{star}</span>
            <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-yellow-400 to-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-400 text-xs">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   ReviewCard — individual review display WITH VOTING
   ═══════════════════════════════════════════════════════════════════ */

function ReviewCard({ review }) {
  const { isAuthenticated, userRole } = useAuthStore();
  const [userVote, setUserVote] = useState(review.user_vote || null);
  const [helpfulCount, setHelpfulCount] = useState(review.helpful_count || 0);
  const [unhelpfulCount, setUnhelpfulCount] = useState(review.unhelpful_count || 0);
  const [voting, setVoting] = useState(false);

  const handleVote = async (voteType) => {
    if (!isAuthenticated) {
      toast.error('Please log in to vote');
      return;
    }
    if (voting) return;

    // Toggle vote: if already voted same, remove it
    const newVote = userVote === voteType ? null : voteType;
    setVoting(true);

    // Optimistic update
    const prevVote = userVote;
    const prevHelpful = helpfulCount;
    const prevUnhelpful = unhelpfulCount;

    if (prevVote === 'helpful') setHelpfulCount(c => c - 1);
    if (prevVote === 'unhelpful') setUnhelpfulCount(c => c - 1);
    if (newVote === 'helpful') setHelpfulCount(c => c + 1);
    if (newVote === 'unhelpful') setUnhelpfulCount(c => c + 1);
    setUserVote(newVote);

    try {
      await reviewsAPI.voteReview(review.id, newVote || 'remove');
    } catch {
      // Revert on error
      setHelpfulCount(prevHelpful);
      setUnhelpfulCount(prevUnhelpful);
      setUserVote(prevVote);
      toast.error('Failed to register vote');
    } finally {
      setVoting(false);
    }
  };

  return (
    <div className="bg-white/70 backdrop-blur-sm border border-gray-100 rounded-2xl p-5 md:p-6 hover:shadow-md transition-all duration-300">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold">
            {(review.reviewer_name || 'A').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm">{review.reviewer_name || review.reviewer_email || 'Anonymous'}</p>
            <p className="text-xs text-gray-400">{review.job_title || 'Former Employee'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <StarRating rating={review.rating} size="sm" />
          <span className="text-sm font-bold text-gray-900">{review.rating}</span>
        </div>
      </div>

      {review.title && (
        <h4 className="font-semibold text-gray-900 mb-2">{review.title}</h4>
      )}

      {review.review_text && (
        <p className="text-gray-600 text-sm leading-relaxed mb-3">{review.review_text}</p>
      )}

      {(review.pros || review.cons) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          {review.pros && (
            <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold mb-1">
                <ThumbsUp className="w-3.5 h-3.5" /> Pros
              </div>
              <p className="text-sm text-gray-700">{review.pros}</p>
            </div>
          )}
          {review.cons && (
            <div className="bg-red-50/60 border border-red-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-red-700 text-xs font-semibold mb-1">
                <ThumbsDown className="w-3.5 h-3.5" /> Cons
              </div>
              <p className="text-sm text-gray-700">{review.cons}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-gray-50">
        <span className="text-xs text-gray-400">{review.created_at ? formatRelativeDate(review.created_at) : ''}</span>
        <div className="flex items-center gap-3">
          {/* Voting buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleVote('helpful')}
              disabled={voting}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                userVote === 'helpful'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-emerald-600'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{helpfulCount}</span>
            </button>
            <button
              onClick={() => handleVote('unhelpful')}
              disabled={voting}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                userVote === 'unhelpful'
                  ? 'bg-red-100 text-red-700'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-red-600'
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              <span>{unhelpfulCount}</span>
            </button>
          </div>
          {review.is_current_employee && (
            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full text-xs font-medium">Current Employee</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   WriteReviewModal — form for submitting a review
   ═══════════════════════════════════════════════════════════════════ */

function WriteReviewModal({ companyId, companyName, onClose, onSubmitted }) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [isCurrentEmployee, setIsCurrentEmployee] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }
    setSubmitting(true);
    try {
      await reviewsAPI.createReview({
        employer_id: companyId,
        rating,
        title: title.trim() || undefined,
        review_text: reviewText.trim() || undefined,
        pros: pros.trim() || undefined,
        cons: cons.trim() || undefined,
        job_title: jobTitle.trim() || undefined,
        is_current_employee: isCurrentEmployee,
      });
      toast.success('Review submitted successfully!');
      onSubmitted?.();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
          <div>
            <h2 className="font-bold text-gray-900">Write a Review</h2>
            <p className="text-sm text-gray-500">{companyName}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Rating */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Your Rating *</label>
            <StarRating rating={rating} size="lg" interactive onChange={setRating} />
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Review Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summarize your experience"
              maxLength={100}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Review Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Your Review</label>
            <textarea
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share your experience working at this company..."
              rows={4}
              maxLength={2000}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* Pros & Cons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 mb-1">
                <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" /> Pros
              </label>
              <textarea
                value={pros}
                onChange={(e) => setPros(e.target.value)}
                placeholder="What did you like?"
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 mb-1">
                <ThumbsDown className="w-3.5 h-3.5 text-red-500" /> Cons
              </label>
              <textarea
                value={cons}
                onChange={(e) => setCons(e.target.value)}
                placeholder="What could improve?"
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
              />
            </div>
          </div>

          {/* Job Title & Current Employee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your Job Title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCurrentEmployee}
                  onChange={(e) => setIsCurrentEmployee(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-700">I currently work here</span>
              </label>
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || rating === 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Submitting...</>
              ) : (
                <><Send className="w-4 h-4" /> Submit Review</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════════ */

export default function CompanyReviewsPage() {
  const { isAuthenticated, userRole } = useAuthStore();
  const navigate = useNavigate();

  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [companySearch, setCompanySearch] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [summary, setSummary] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [showWriteReview, setShowWriteReview] = useState(false);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [totalReviewPages, setTotalReviewPages] = useState(1);

  const debouncedCompanySearch = useDebounce(companySearch, 300);

  // Fetch companies for dropdown
  useEffect(() => {
    if (!debouncedCompanySearch) {
      setCompanies([]);
      return;
    }
    jobsAPI.getCompanies({ q: debouncedCompanySearch, page_size: 8 })
      .then((res) => setCompanies(res.data.items || res.data || []))
      .catch(() => setCompanies([]));
  }, [debouncedCompanySearch]);

  // Fetch reviews when a company is selected
  const fetchReviews = useCallback(async (companyId, page = 1) => {
    if (!companyId) return;
    setReviewsLoading(true);
    try {
      const [reviewsRes, summaryRes] = await Promise.all([
        reviewsAPI.getCompanyReviews(companyId, { page, page_size: 10 }),
        reviewsAPI.getReviewSummary(companyId).catch(() => ({ data: null })),
      ]);
      setReviews(reviewsRes.data.items || reviewsRes.data || []);
      setTotalReviewPages(reviewsRes.data.pages || reviewsRes.data.total_pages || 1);
      setSummary(summaryRes.data);
    } catch {
      setReviews([]);
      setSummary(null);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  const handleSelectCompany = (company) => {
    setSelectedCompany(company);
    setCompanySearch(company.name);
    setShowCompanyDropdown(false);
    setReviewsPage(1);
    setLoading(true);
    fetchReviews(company.id, 1).finally(() => setLoading(false));
  };

  const handleReviewsPageChange = (page) => {
    setReviewsPage(page);
    fetchReviews(selectedCompany.id, page);
  };

  const isSeeker = isAuthenticated && userRole === 'JOB_SEEKER';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Header */}
      <section className="relative bg-gradient-to-br from-indigo-600 via-blue-700 to-purple-800 text-white overflow-hidden">
        <div className="absolute inset-0 animate-pulse" style={{
          background: 'linear-gradient(135deg, rgba(79,70,229,0.6) 0%, rgba(37,99,235,0.4) 25%, rgba(147,51,234,0.5) 50%, rgba(37,99,235,0.4) 75%, rgba(79,70,229,0.6) 100%)',
          backgroundSize: '400% 400%',
          animation: 'gradientShift 8s ease infinite',
        }} />
        <style>{`
          @keyframes gradientShift {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
        `}</style>

        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-sm font-medium mb-4">
              <Star className="w-4 h-4 text-yellow-300" fill="currentColor" />
              Company Reviews
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold mb-3 tracking-tight">
              Company Reviews
            </h1>
            <p className="text-blue-100 text-lg max-w-2xl mx-auto">
              Read honest reviews from employees. Make informed decisions about your next career move.
            </p>
          </div>

          {/* Company Search */}
          <div className="max-w-xl mx-auto">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={companySearch}
                onChange={(e) => {
                  setCompanySearch(e.target.value);
                  setShowCompanyDropdown(true);
                  if (selectedCompany && e.target.value !== selectedCompany.name) {
                    setSelectedCompany(null);
                    setSummary(null);
                    setReviews([]);
                  }
                }}
                onFocus={() => setShowCompanyDropdown(true)}
                placeholder="Search for a company..."
                className="w-full bg-white/95 backdrop-blur-md rounded-xl pl-12 pr-4 py-3.5 text-gray-900 placeholder:text-gray-400 shadow-2xl shadow-indigo-900/30 focus:outline-none focus:ring-2 focus:ring-indigo-400 text-base"
              />

              {/* Dropdown */}
              {showCompanyDropdown && companies.length > 0 && (
                <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-30 max-h-64 overflow-y-auto">
                  {companies.map((company) => (
                    <button
                      key={company.id}
                      onClick={() => handleSelectCompany(company)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-indigo-50 transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center text-indigo-700 font-bold text-xs shrink-0">
                        {(company.name || 'C').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 text-sm truncate">{company.name}</p>
                        {company.industry && (
                          <p className="text-xs text-gray-400">{company.industry}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0 z-10">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 30L48 28C96 26 192 22 288 24C384 26 480 34 576 36C672 38 768 34 864 30C960 26 1056 22 1152 24C1248 26 1344 34 1392 38L1440 42V60H0V30Z" fill="#f9fafb" />
          </svg>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!selectedCompany ? (
          /* No company selected - show prompt */
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Building2 className="w-10 h-10 text-indigo-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Search for a Company</h2>
            <p className="text-gray-500 max-w-md mx-auto mb-8">
              Type a company name in the search bar above to view employee reviews and ratings.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {['Google', 'Microsoft', 'Amazon', 'Stripe'].map((name) => (
                <button
                  key={name}
                  onClick={() => {
                    setCompanySearch(name);
                    setShowCompanyDropdown(true);
                  }}
                  className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 transition-all"
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        ) : loading || reviewsLoading ? (
          <PageLoader />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left: Rating Summary */}
            <div className="lg:col-span-1">
              <div className="bg-white/70 backdrop-blur-sm border border-gray-100 rounded-2xl p-6 sticky top-20">
                {/* Company info */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center text-indigo-700 font-bold text-sm">
                    {(selectedCompany.name || 'C').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="font-bold text-gray-900">{selectedCompany.name}</h2>
                    {selectedCompany.industry && (
                      <p className="text-xs text-gray-400">{selectedCompany.industry}</p>
                    )}
                  </div>
                </div>

                {/* Overall rating */}
                {summary && (
                  <>
                    <div className="text-center mb-6">
                      <div className="text-5xl font-extrabold text-gray-900 mb-1">
                        {summary.average_rating?.toFixed(1) || '—'}
                      </div>
                      <StarRating rating={Math.round(summary.average_rating || 0)} size="md" />
                      <p className="text-sm text-gray-500 mt-1">
                        Based on {summary.total_reviews || reviews.length} review{(summary.total_reviews || reviews.length) !== 1 ? 's' : ''}
                      </p>
                    </div>

                    {/* Star distribution */}
                    {summary.rating_distribution && (
                      <div className="mb-6">
                        <h3 className="text-sm font-semibold text-gray-700 mb-3">Rating Breakdown</h3>
                        <StarDistribution
                          distribution={summary.rating_distribution}
                          totalReviews={summary.total_reviews || 0}
                        />
                      </div>
                    )}
                  </>
                )}

                {!summary && reviews.length === 0 && (
                  <div className="text-center py-6">
                    <StarOff className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 text-sm">No reviews yet</p>
                  </div>
                )}

                {/* Write a Review button */}
                {isSeeker && (
                  <button
                    onClick={() => setShowWriteReview(true)}
                    className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200"
                  >
                    <PenLine className="w-4 h-4" /> Write a Review
                  </button>
                )}

                {/* Browse companies link */}
                <Link
                  to="/companies"
                  className="w-full mt-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-indigo-600 hover:bg-indigo-50 rounded-xl text-sm font-medium transition-colors"
                >
                  <Building2 className="w-4 h-4" /> Browse All Companies
                </Link>
              </div>
            </div>

            {/* Right: Reviews list */}
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-gray-900">
                  Employee Reviews
                  {reviews.length > 0 && (
                    <span className="text-gray-400 font-normal ml-2">({reviews.length})</span>
                  )}
                </h3>
                {isSeeker && (
                  <button
                    onClick={() => setShowWriteReview(true)}
                    className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 transition-colors"
                  >
                    <PenLine className="w-3.5 h-3.5" /> Write a Review
                  </button>
                )}
              </div>

              {reviews.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No reviews yet"
                  description={isSeeker
                    ? "Be the first to share your experience at this company."
                    : "No one has reviewed this company yet."
                  }
                  action={
                    isSeeker ? (
                      <button
                        onClick={() => setShowWriteReview(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors"
                      >
                        <PenLine className="w-4 h-4" /> Write the First Review
                      </button>
                    ) : null
                  }
                />
              ) : (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}

                  {/* Pagination */}
                  {totalReviewPages > 1 && (
                    <div className="flex items-center justify-center gap-2 pt-6">
                      <button
                        onClick={() => handleReviewsPageChange(reviewsPage - 1)}
                        disabled={reviewsPage <= 1}
                        className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        Previous
                      </button>
                      <span className="text-sm text-gray-500">
                        Page {reviewsPage} of {totalReviewPages}
                      </span>
                      <button
                        onClick={() => handleReviewsPageChange(reviewsPage + 1)}
                        disabled={reviewsPage >= totalReviewPages}
                        className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Write Review Modal */}
      {showWriteReview && selectedCompany && (
        <WriteReviewModal
          companyId={selectedCompany.id}
          companyName={selectedCompany.name}
          onClose={() => setShowWriteReview(false)}
          onSubmitted={() => fetchReviews(selectedCompany.id, reviewsPage)}
        />
      )}
    </div>
  );
}
