import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { interviewsAPI } from '../../api/interviews';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import {
  MessageSquare, Star, Clock, ChevronDown, ChevronUp, Plus,
  Briefcase, BarChart3, Award, Users, ThumbsUp, Building2,
  TrendingUp, Filter
} from 'lucide-react';
import { formatRelativeDate } from '../../utils/formatters';
import { toast } from 'sonner';

export default function InterviewReviewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const employerId = searchParams.get('employer_id');
  const companyName = searchParams.get('company') || 'Company';

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [difficulty, setDifficulty] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => {
    if (!employerId) return;
    setLoading(true);
    interviewsAPI.getInterviewReviews(employerId, { page, difficulty: difficulty || undefined, result: result || undefined })
      .then(res => {
        setReviews(res.data.items || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [employerId, page, difficulty, result]);

  useEffect(() => {
    if (!employerId) return;
    interviewsAPI.getInterviewSummary(employerId)
      .then(res => setSummary(res.data))
      .catch(() => {});
  }, [employerId]);

  const handleSubmit = async (data) => {
    try {
      await interviewsAPI.createInterviewReview({ ...data, employer_id: parseInt(employerId) });
      toast.success('Interview review submitted for approval');
      setShowForm(false);
      setPage(1);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to submit review');
    }
  };

  if (!employerId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Interview Reviews</h2>
        <p className="text-gray-500 mb-6">Select a company to view interview reviews.</p>
        <Link to="/companies" className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
          Browse Companies
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link to={`/companies/${employerId}`} className="text-indigo-600 hover:text-indigo-700 text-sm font-medium mb-1 flex items-center gap-1">
            &larr; Back to {companyName}
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-900">Interview Reviews</h1>
          <p className="text-gray-500 mt-1">{companyName} interview experiences shared by candidates</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Share Your Experience
        </button>
      </div>

      {/* Summary Stats */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="text-2xl font-bold text-indigo-600">{summary.total_reviews}</div>
            <div className="text-xs text-gray-500">Reviews</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="text-2xl font-bold text-yellow-500 flex items-center justify-center gap-1">
              <Star className="w-5 h-5 fill-current" />{summary.average_rating}
            </div>
            <div className="text-xs text-gray-500">Avg Rating</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{summary.average_rounds}</div>
            <div className="text-xs text-gray-500">Avg Rounds</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="text-2xl font-bold text-emerald-600">{summary.offer_rate}%</div>
            <div className="text-xs text-gray-500">Offer Rate</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="text-2xl font-bold text-orange-600">
              {summary.difficulty_distribution?.MEDIUM > summary.difficulty_distribution?.HARD ? 'Medium' : 'Hard'}
            </div>
            <div className="text-xs text-gray-500">Avg Difficulty</div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6">
        <Filter className="w-4 h-4 text-gray-400" />
        <select
          value={difficulty}
          onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 focus:border-transparent outline-none"
        >
          <option value="">All Difficulty</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
        </select>
        <select
          value={result}
          onChange={(e) => { setResult(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 focus:border-transparent outline-none"
        >
          <option value="">All Results</option>
          <option value="OFFER">Got Offer</option>
          <option value="NO_OFFER">No Offer</option>
          <option value="PENDING">Pending</option>
        </select>
        <span className="text-sm text-gray-500 ml-auto">{total} review{total !== 1 ? 's' : ''}</span>
      </div>

      {/* Reviews List */}
      {loading ? (
        <LoadingSpinner />
      ) : reviews.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No interview reviews yet" description="Be the first to share your interview experience at this company." />
      ) : (
        <div className="space-y-4">
          {reviews.map(review => (
            <InterviewReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <Pagination page={page} pages={pages} onChange={setPage} />
      )}

      {/* Submit Review Modal */}
      {showForm && (
        <InterviewReviewForm
          employerId={employerId}
          onClose={() => setShowForm(false)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

function InterviewReviewCard({ review }) {
  const [expanded, setExpanded] = useState(false);
  const difficultyColor = { EASY: 'bg-green-50 text-green-700', MEDIUM: 'bg-yellow-50 text-yellow-700', HARD: 'bg-red-50 text-red-700' };
  const resultColor = { OFFER: 'bg-emerald-50 text-emerald-700', NO_OFFER: 'bg-gray-50 text-gray-600', PENDING: 'bg-blue-50 text-blue-700' };

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-900">{review.title}</h3>
          <p className="text-sm text-gray-500">{review.reviewer_name} &middot; {review.job_title}</p>
        </div>
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-yellow-400 fill-current' : 'text-gray-200'}`} />
          ))}
        </div>
      </div>

      <p className="text-gray-600 text-sm mb-4 line-clamp-3">{review.review_text}</p>

      <div className="flex flex-wrap gap-2 mb-3">
        {review.difficulty && (
          <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${difficultyColor[review.difficulty] || 'bg-gray-50 text-gray-600'}`}>
            {review.difficulty}
          </span>
        )}
        {review.interview_result && (
          <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${resultColor[review.interview_result] || 'bg-gray-50 text-gray-600'}`}>
            {review.interview_result === 'OFFER' ? 'Got Offer' : review.interview_result === 'NO_OFFER' ? 'No Offer' : 'Pending'}
          </span>
        )}
        {review.interview_rounds && (
          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md text-xs font-medium">
            {review.interview_rounds} round{review.interview_rounds > 1 ? 's' : ''}
          </span>
        )}
        {review.interview_duration && (
          <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded-md text-xs font-medium">
            {review.interview_duration}
          </span>
        )}
      </div>

      {review.tips && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 mb-3">
          <p className="text-xs font-medium text-emerald-700 mb-1">Tips</p>
          <p className="text-sm text-emerald-800">{review.tips}</p>
        </div>
      )}

      {review.interview_questions && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {expanded ? 'Hide' : 'Show'} Interview Questions
        </button>
      )}

      {expanded && review.interview_questions && (
        <div className="mt-3 bg-gray-50 rounded-lg p-3">
          {(() => {
            try {
              const questions = JSON.parse(review.interview_questions);
              return (
                <ul className="space-y-2">
                  {questions.map((q, i) => (
                    <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                      <span className="text-indigo-500 font-medium shrink-0">Q{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              );
            } catch {
              return <p className="text-sm text-gray-600">{review.interview_questions}</p>;
            }
          })()}
        </div>
      )}

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-50">
        <span className="text-xs text-gray-400">{formatRelativeDate(review.created_at)}</span>
      </div>
    </div>
  );
}

function InterviewReviewForm({ employerId, onClose, onSubmit }) {
  const [form, setForm] = useState({
    rating: 4, title: '', review_text: '', job_title: '',
    interview_rounds: '', difficulty: 'MEDIUM', interview_result: '',
    interview_duration: '', tips: '', interview_questions: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.review_text || !form.job_title) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        interview_rounds: form.interview_rounds ? parseInt(form.interview_rounds) : null,
        interview_questions: form.interview_questions ? JSON.stringify(form.interview_questions.split('\n').filter(q => q.trim())) : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal onClose={onClose} title="Share Your Interview Experience">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Job Title *</label>
          <input type="text" value={form.job_title} onChange={e => handleChange('job_title', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
            placeholder="e.g. Software Engineer" required />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
          <input type="text" value={form.title} onChange={e => handleChange('title', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
            placeholder="Summary of your experience" required />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Experience Details *</label>
          <textarea value={form.review_text} onChange={e => handleChange('review_text', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none min-h-[100px]"
            placeholder="Describe your interview experience..." required />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
            <select value={form.rating} onChange={e => handleChange('rating', parseInt(e.target.value))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none">
              {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
            <select value={form.difficulty} onChange={e => handleChange('difficulty', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none">
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rounds</label>
            <input type="number" value={form.interview_rounds} onChange={e => handleChange('interview_rounds', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
              placeholder="e.g. 3" min="1" max="20" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Result</label>
            <select value={form.interview_result} onChange={e => handleChange('interview_result', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none">
              <option value="">Select</option>
              <option value="OFFER">Got Offer</option>
              <option value="NO_OFFER">No Offer</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Interview Questions (one per line)</label>
          <textarea value={form.interview_questions} onChange={e => handleChange('interview_questions', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none min-h-[80px]"
            placeholder="What were you asked?&#10;e.g. Tell me about yourself&#10;e.g. Explain closures in JavaScript" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Tips for Candidates</label>
          <textarea value={form.tips} onChange={e => handleChange('tips', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
            placeholder="Any advice for future candidates?" />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={submitting}
            className="px-6 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit Review'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
