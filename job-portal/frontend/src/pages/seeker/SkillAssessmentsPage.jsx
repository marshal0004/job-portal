import { useState, useEffect, useCallback } from 'react';
import { assessmentsAPI } from '../../api/assessments';
import { toast } from 'sonner';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import AssessmentQuiz from '../../components/assessments/AssessmentQuiz';
import {
  Award, Clock, CheckCircle, XCircle, Target, Zap,
  ChevronRight, Trophy, BarChart3, X
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatRelativeDate } from '../../utils/formatters';

const DIFFICULTY_CONFIG = {
  beginner: { label: 'Beginner', color: 'bg-green-100 text-green-700 border-green-200', variant: 'success' },
  intermediate: { label: 'Intermediate', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', variant: 'warning' },
  advanced: { label: 'Advanced', color: 'bg-red-100 text-red-700 border-red-200', variant: 'danger' },
};

export default function SkillAssessmentsPage() {
  const [assessments, setAssessments] = useState([]);
  const [badges, setBadges] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState([]);

  // Quiz state
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [startingAssessment, setStartingAssessment] = useState(null);
  const [showQuizModal, setShowQuizModal] = useState(false);

  // Attempts history
  const [showHistory, setShowHistory] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [assessmentsRes, badgesRes, attemptsRes] = await Promise.allSettled([
        assessmentsAPI.getAssessments(),
        assessmentsAPI.getMyBadges(),
        assessmentsAPI.getMyAttempts({ page: 1, page_size: 50 }),
      ]);

      if (assessmentsRes.status === 'fulfilled') {
        const list = assessmentsRes.value.data?.items || assessmentsRes.value.data || [];
        setAssessments(list);
        const cats = [...new Set(list.map(a => a.category).filter(Boolean))];
        setCategories(cats);
      }
      if (badgesRes.status === 'fulfilled') {
        setBadges(badgesRes.value.data?.items || badgesRes.value.data || []);
      }
      if (attemptsRes.status === 'fulfilled') {
        setAttempts(attemptsRes.value.data?.items || attemptsRes.value.data || []);
      }
    } catch {
      toast.error('Failed to load assessments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const handleStartAssessment = async (assessment) => {
    setStartingAssessment(assessment.id);
    try {
      const res = await assessmentsAPI.startAttempt(assessment.id);
      const attemptData = res.data;
      setActiveAssessment(assessment);
      setActiveAttempt(attemptData);
      setShowQuizModal(true);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to start assessment');
    } finally {
      setStartingAssessment(null);
    }
  };

  const handleSubmitAttempt = async (attemptId, data) => {
    const res = await assessmentsAPI.submitAttempt(attemptId, data);
    return res;
  };

  const handleQuizComplete = () => {
    setTimeout(() => {
      loadData();
    }, 500);
  };

  const handleCloseQuiz = () => {
    setShowQuizModal(false);
    setActiveAssessment(null);
    setActiveAttempt(null);
  };

  const filteredAssessments = categoryFilter
    ? assessments.filter(a => a.category === categoryFilter)
    : assessments;

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900">Skill Assessments</h1>
        <p className="text-gray-500 mt-1">Test your skills and earn badges to showcase your expertise</p>
      </div>

      {/* My Badges Section */}
      {badges.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" /> My Badges
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-thin">
            {badges.map((badge, i) => (
              <div
                key={badge.id || i}
                className="flex-shrink-0 flex flex-col items-center gap-2 p-4 bg-gradient-to-br from-yellow-50 to-amber-50 rounded-xl border border-yellow-200 min-w-[130px] hover:shadow-md transition-shadow"
              >
                <div className="w-12 h-12 rounded-full bg-yellow-100 border-2 border-yellow-300 flex items-center justify-center">
                  <Award className="w-6 h-6 text-yellow-600" />
                </div>
                <span className="text-sm font-semibold text-gray-900 text-center leading-tight">
                  {badge.skill_name || badge.name}
                </span>
                <span className="text-xs text-yellow-700 font-bold">{badge.score}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assessments Grid */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Target className="w-5 h-5 text-sky-600" /> Available Assessments
          </h2>
          <div className="flex items-center gap-3">
            {categories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            )}
            <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)}>
              <BarChart3 className="w-4 h-4 mr-1" />
              {showHistory ? 'Hide History' : 'My History'}
            </Button>
          </div>
        </div>

        {filteredAssessments.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No assessments available"
            description="Check back later for new skill assessments."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssessments.map(assessment => {
              const difficulty = DIFFICULTY_CONFIG[assessment.difficulty?.toLowerCase()] || DIFFICULTY_CONFIG.intermediate;
              const isStarting = startingAssessment === assessment.id;

              return (
                <div
                  key={assessment.id}
                  className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all flex flex-col"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{assessment.name}</h3>
                      {assessment.category && (
                        <Badge variant="info" className="mt-1">{assessment.category}</Badge>
                      )}
                    </div>
                    <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', difficulty.color)}>
                      {difficulty.label}
                    </span>
                  </div>

                  {assessment.description && (
                    <p className="text-sm text-gray-500 mb-4 line-clamp-2">{assessment.description}</p>
                  )}

                  <div className="flex items-center gap-4 text-xs text-gray-400 mb-4">
                    {assessment.time_limit_minutes && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {assessment.time_limit_minutes} min
                      </span>
                    )}
                    {assessment.question_count != null && (
                      <span className="flex items-center gap-1">
                        <Target className="w-3.5 h-3.5" /> {assessment.question_count} questions
                      </span>
                    )}
                    {assessment.passing_score != null && (
                      <span className="flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5" /> Pass: {assessment.passing_score}%
                      </span>
                    )}
                  </div>

                  <div className="mt-auto">
                    <Button
                      className="w-full"
                      size="sm"
                      onClick={() => handleStartAssessment(assessment)}
                      loading={isStarting}
                      disabled={isStarting}
                    >
                      {isStarting ? 'Starting...' : 'Start Assessment'}
                      {!isStarting && <ChevronRight className="w-4 h-4 ml-1" />}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Attempt History */}
      {showHistory && (
        <div className="mb-8">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-600" /> My Assessment History
          </h2>
          {attempts.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No attempts yet"
              description="Complete an assessment to see your history here."
            />
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Assessment</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Score</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Result</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {attempts.map((attempt, i) => {
                      const passed = attempt.passed;
                      const score = attempt.score;
                      return (
                        <tr key={attempt.id || i} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium text-gray-900">
                              {attempt.assessment_name || attempt.assessment_id || `Attempt #${i + 1}`}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    'h-full rounded-full',
                                    score >= 70 ? 'bg-emerald-500' : score >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                                  )}
                                  style={{ width: `${score}%` }}
                                />
                              </div>
                              <span className="text-sm font-bold text-gray-700">{score}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {passed ? (
                              <Badge variant="success">
                                <CheckCircle className="w-3 h-3 mr-0.5" /> Passed
                              </Badge>
                            ) : (
                              <Badge variant="danger">
                                <XCircle className="w-3 h-3 mr-0.5" /> Failed
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm text-gray-500">
                              {attempt.completed_at
                                ? formatRelativeDate(attempt.completed_at)
                                : attempt.created_at
                                  ? formatRelativeDate(attempt.created_at)
                                  : '—'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Quiz Modal ─── */}
      <Modal
        isOpen={showQuizModal && !!activeAssessment}
        onClose={handleCloseQuiz}
        title={activeAssessment?.name || 'Assessment'}
        size="xl"
      >
        <div className="max-h-[80vh] overflow-y-auto pr-1">
          {activeAssessment && (
            <AssessmentQuiz
              assessment={activeAssessment}
              attempt={activeAttempt}
              onSubmit={handleSubmitAttempt}
              onComplete={handleQuizComplete}
            />
          )}
        </div>
        <div className="flex justify-end pt-3 border-t border-gray-100 mt-4">
          <Button variant="outline" onClick={handleCloseQuiz}>
            <X className="w-4 h-4 mr-1" /> Exit Quiz
          </Button>
        </div>
      </Modal>
    </div>
  );
}
