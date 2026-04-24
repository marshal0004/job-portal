import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { matchingAPI } from '../../api/matching';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import {
  Brain, Target, TrendingUp, DollarSign, Briefcase, Star,
  Zap, ChevronRight, CheckCircle2, XCircle, BarChart3,
  Sparkles, ArrowRight, MapPin, Building2, Clock, Award,
  Loader2, Search
} from 'lucide-react';
import { formatSalary } from '../../utils/formatters';
import { toast } from 'sonner';

function getScoreColor(score) {
  if (score >= 80) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
  if (score >= 60) return 'text-amber-600 bg-amber-50 border-amber-200';
  if (score >= 40) return 'text-orange-600 bg-orange-50 border-orange-200';
  return 'text-red-600 bg-red-50 border-red-200';
}

function getScoreRingColor(score) {
  if (score >= 80) return 'stroke-emerald-500';
  if (score >= 60) return 'stroke-amber-500';
  if (score >= 40) return 'stroke-orange-500';
  return 'stroke-red-500';
}

function ScoreRing({ score, size = 48 }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className="stroke-gray-100"
          strokeWidth="4"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className={getScoreRingColor(score)}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={`text-xs font-bold ${getScoreColor(score).split(' ')[0]}`}>
          {score}%
        </span>
      </div>
    </div>
  );
}

export default function AIMatchingPage() {
  const [insights, setInsights] = useState(null);
  const [matchedJobs, setMatchedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [applyingId, setApplyingId] = useState(null);
  const [fitModal, setFitModal] = useState(null);
  const [fitLoading, setFitLoading] = useState(false);
  const [fitData, setFitData] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [insightsRes, jobsRes] = await Promise.all([
        matchingAPI.getInsights().catch(() => null),
        matchingAPI.getMatchedJobs({ page, page_size: 10 }),
      ]);
      if (insightsRes) setInsights(insightsRes.data);
      setMatchedJobs(jobsRes.data.items || jobsRes.data || []);
      setPages(jobsRes.data.pages || jobsRes.data.total_pages || 1);
    } catch (err) {
      console.error('Failed to fetch matching data:', err);
      setError('Failed to load AI matching data');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleEasyApply = async (jobId) => {
    setApplyingId(jobId);
    try {
      await matchingAPI.easyApply(jobId);
      toast.success('Application submitted!');
      setMatchedJobs((prev) =>
        prev.map((j) => j.id === jobId ? { ...j, applied: true } : j)
      );
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to apply');
    } finally {
      setApplyingId(null);
    }
  };

  const handleCalculateFit = async (jobId) => {
    setFitLoading(true);
    setFitData(null);
    setFitModal(jobId);
    try {
      const res = await matchingAPI.getJobFit(jobId);
      setFitData(res.data);
    } catch (err) {
      toast.error('Failed to calculate job fit');
      setFitData(null);
    } finally {
      setFitLoading(false);
    }
  };

  if (loading) return <PageLoader />;

  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <EmptyState icon={Brain} title={error} description="Please try again later" />
        <Button onClick={fetchData} className="mt-4">Try Again</Button>
      </div>
    );
  }

  const topSkills = insights?.top_skills || insights?.skills || [];
  const salaryRange = insights?.salary_range || insights?.salary || {};
  const experienceMatch = insights?.experience_match || insights?.experience || null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Brain className="w-7 h-7 text-emerald-600" />
          AI Job Matching
        </h1>
        <p className="text-gray-500 mt-1">Jobs matched to your skills and experience using AI</p>
      </div>

      {/* Insights Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {/* Top Skills */}
        <Card className="hover:shadow-md transition-shadow">
          <CardContent>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="font-semibold text-gray-900 text-sm">Your Top Skills</h3>
            </div>
            {topSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {topSkills.slice(0, 6).map((skill, i) => (
                  <Badge key={i} variant="success" className="text-xs">
                    {typeof skill === 'string' ? skill : skill.name || skill.skill}
                  </Badge>
                ))}
                {topSkills.length > 6 && (
                  <Badge variant="default" className="text-xs">+{topSkills.length - 6}</Badge>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400">Complete your profile to see matched skills</p>
            )}
          </CardContent>
        </Card>

        {/* Salary Range */}
        <Card className="hover:shadow-md transition-shadow">
          <CardContent>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="font-semibold text-gray-900 text-sm">Expected Salary Range</h3>
            </div>
            {salaryRange.min || salaryRange.max ? (
              <div>
                <p className="text-xl font-bold text-gray-900">
                  {formatSalary(salaryRange.min, salaryRange.max, salaryRange.currency)}
                </p>
                <p className="text-xs text-gray-400 mt-1">Based on your experience and market data</p>
              </div>
            ) : (
              <p className="text-sm text-gray-400">Salary insights will appear after profile completion</p>
            )}
          </CardContent>
        </Card>

        {/* Experience Match */}
        <Card className="hover:shadow-md transition-shadow">
          <CardContent>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center">
                <Target className="w-4 h-4 text-teal-600" />
              </div>
              <h3 className="font-semibold text-gray-900 text-sm">Experience Match</h3>
            </div>
            {experienceMatch ? (
              <div>
                <p className="text-xl font-bold text-gray-900">
                  {experienceMatch.level || experienceMatch.years || 'N/A'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {experienceMatch.description || `${experienceMatch.years || 0} years of experience`}
                </p>
                {experienceMatch.score !== undefined && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-gray-500">Match level</span>
                      <span className="font-medium text-emerald-600">{experienceMatch.score}%</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${experienceMatch.score}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400">Experience analysis coming soon</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Matched Jobs */}
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-600" />
          Matched Jobs
        </h2>
      </div>

      {matchedJobs.length === 0 ? (
        <Card>
          <CardContent className="text-center py-16">
            <Brain className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No matched jobs yet</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-4">
              Complete your profile with skills and experience to get AI-matched job recommendations
            </p>
            <Link to="/seeker/profile">
              <Button>
                Complete Profile <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {matchedJobs.map((job) => {
            const matchScore = job.match_score || job.score || 0;
            const matchedSkills = job.matched_skills || job.skills_matched || [];
            const missingSkills = job.missing_skills || job.skills_missing || [];

            return (
              <Card key={job.id} className="hover:shadow-md transition-shadow">
                <CardContent>
                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Score Badge */}
                    <div className="flex-shrink-0 flex sm:flex-col items-center sm:items-center gap-2 sm:gap-1">
                      <ScoreRing score={matchScore} size={56} />
                      <span className="text-xs text-gray-500 font-medium">Match</span>
                    </div>

                    {/* Job Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link to={`/jobs/${job.id}`} className="group">
                            <h3 className="text-base font-semibold text-gray-900 group-hover:text-emerald-600 transition-colors">
                              {job.title}
                            </h3>
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-gray-500">
                            {job.company_name && (
                              <span className="flex items-center gap-1">
                                <Building2 className="w-3.5 h-3.5" />
                                {job.company_name}
                              </span>
                            )}
                            {job.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {job.location}
                              </span>
                            )}
                            {(job.salary_min || job.salary_max) && (
                              <span className="flex items-center gap-1">
                                <DollarSign className="w-3.5 h-3.5" />
                                {formatSalary(job.salary_min, job.salary_max, job.salary_currency)}
                              </span>
                            )}
                            {job.work_model && (
                              <Badge variant="info" className="text-[10px]">
                                {job.work_model}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Matched Skills */}
                      {matchedSkills.length > 0 && (
                        <div className="mt-3">
                          <p className="text-xs text-gray-400 mb-1.5 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            Matched Skills
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {matchedSkills.slice(0, 8).map((skill, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-xs font-medium"
                              >
                                {typeof skill === 'string' ? skill : skill.name || skill}
                              </span>
                            ))}
                            {matchedSkills.length > 8 && (
                              <span className="px-2 py-0.5 bg-gray-50 text-gray-500 rounded-md text-xs">
                                +{matchedSkills.length - 8}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Missing Skills */}
                      {missingSkills.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs text-gray-400 mb-1.5 flex items-center gap-1">
                            <XCircle className="w-3 h-3 text-red-400" />
                            Skills to Develop
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {missingSkills.slice(0, 5).map((skill, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded-md text-xs font-medium"
                              >
                                {typeof skill === 'string' ? skill : skill.name || skill}
                              </span>
                            ))}
                            {missingSkills.length > 5 && (
                              <span className="px-2 py-0.5 bg-gray-50 text-gray-500 rounded-md text-xs">
                                +{missingSkills.length - 5}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex sm:flex-col items-center gap-2 flex-shrink-0 sm:justify-center">
                      {job.applied ? (
                        <Button variant="outline" size="sm" disabled className="w-full">
                          <CheckCircle2 className="w-4 h-4 mr-1" /> Applied
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleEasyApply(job.id)}
                          loading={applyingId === job.id}
                          disabled={applyingId !== null}
                          className="w-full"
                        >
                          <Zap className="w-4 h-4 mr-1" /> Easy Apply
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCalculateFit(job.id)}
                        className="w-full"
                      >
                        <BarChart3 className="w-4 h-4 mr-1" /> Calculate Fit
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
              >
                Previous
              </button>
              <span className="text-sm text-gray-500">Page {page} of {pages}</span>
              <button
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page >= pages}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Job Fit Detail Modal */}
      <Modal
        isOpen={fitModal !== null}
        onClose={() => { setFitModal(null); setFitData(null); }}
        title="Job Fit Analysis"
        size="lg"
      >
        {fitLoading ? (
          <div className="text-center py-12">
            <div className="w-8 h-8 animate-spin rounded-full border-3 border-gray-200 border-t-emerald-600 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">Analyzing job fit...</p>
            <p className="text-sm text-gray-400 mt-1">Our AI is comparing your profile with the job requirements</p>
          </div>
        ) : fitData ? (
          <div className="space-y-6">
            {/* Overall Score */}
            <div className="text-center py-4">
              <ScoreRing score={fitData.overall_score || fitData.score || 0} size={80} />
              <p className="text-lg font-bold text-gray-900 mt-2">
                {fitData.overall_score || fitData.score || 0}% Match
              </p>
              <p className="text-sm text-gray-500">
                {fitData.overall_score >= 80
                  ? 'Excellent match! This job aligns well with your profile.'
                  : fitData.overall_score >= 60
                  ? 'Good match. You meet most of the key requirements.'
                  : fitData.overall_score >= 40
                  ? 'Partial match. Some skills development may be needed.'
                  : 'Low match. Consider building skills in the missing areas.'}
              </p>
            </div>

            {/* Breakdown */}
            {fitData.breakdown && fitData.breakdown.length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-3">Detailed Breakdown</h4>
                <div className="space-y-3">
                  {fitData.breakdown.map((item, i) => (
                    <div key={i}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-gray-700 font-medium">{item.category || item.name}</span>
                        <span className="font-semibold text-emerald-600">{item.score}%</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Strengths */}
            {fitData.strengths && fitData.strengths.length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Your Strengths
                </h4>
                <div className="flex flex-wrap gap-2">
                  {fitData.strengths.map((s, i) => (
                    <Badge key={i} variant="success" className="text-sm">{typeof s === 'string' ? s : s.name}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Gaps */}
            {fitData.gaps && fitData.gaps.length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                  Areas to Develop
                </h4>
                <div className="flex flex-wrap gap-2">
                  {fitData.gaps.map((g, i) => (
                    <Badge key={i} variant="warning" className="text-sm">{typeof g === 'string' ? g : g.name}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {fitData.recommendations && fitData.recommendations.length > 0 && (
              <div className="bg-emerald-50 rounded-lg p-4">
                <h4 className="font-semibold text-emerald-900 mb-2 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  AI Recommendations
                </h4>
                <ul className="space-y-1.5">
                  {fitData.recommendations.map((rec, i) => (
                    <li key={i} className="text-sm text-emerald-800 flex items-start gap-2">
                      <ChevronRight className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                      <span>{typeof rec === 'string' ? rec : rec.text || rec.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">Failed to load fit analysis. Please try again.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
