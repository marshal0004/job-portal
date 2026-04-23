import { useState, useEffect } from 'react';
import { careerAPI } from '../../api/career';
import useAuthStore from '../../store/authStore';
import { Target } from 'lucide-react';

export default function JobFitScore({ jobId }) {
  const { isAuthenticated, userRole } = useAuthStore();
  const [score, setScore] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'JOB_SEEKER' || !jobId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    careerAPI.getJobFitScore(jobId)
      .then((res) => setScore(res.data))
      .catch(() => setScore(null))
      .finally(() => setLoading(false));
  }, [jobId, isAuthenticated, userRole]);

  if (!isAuthenticated || userRole !== 'JOB_SEEKER') return null;
  if (loading) {
    return (
      <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl p-4 animate-pulse">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-indigo-100 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-indigo-100 rounded w-24" />
            <div className="h-3 bg-indigo-100 rounded w-32" />
          </div>
        </div>
      </div>
    );
  }
  if (!score) return null;

  const fitScore = score.fit_score || score.score || 0;
  const circumference = 2 * Math.PI * 36;
  const offset = circumference - (fitScore / 100) * circumference;

  const getScoreColor = (s) => {
    if (s >= 80) return 'text-emerald-600';
    if (s >= 60) return 'text-indigo-600';
    if (s >= 40) return 'text-yellow-600';
    return 'text-red-500';
  };

  const getStrokeColor = (s) => {
    if (s >= 80) return '#059669';
    if (s >= 60) return '#4f46e5';
    if (s >= 40) return '#d97706';
    return '#ef4444';
  };

  return (
    <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl p-5">
      <div className="flex items-center gap-4">
        {/* Circular Score Indicator */}
        <div className="relative w-20 h-20 flex-shrink-0">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="36" fill="none" stroke="#e5e7eb" strokeWidth="6" />
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke={getStrokeColor(fitScore)}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-lg font-bold ${getScoreColor(fitScore)}`}>{fitScore}%</span>
          </div>
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-indigo-600" />
            <h3 className="font-semibold text-gray-900 text-sm">Job Fit Score</h3>
          </div>
          <div className="space-y-1.5">
            {score.skills_match !== undefined && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Skills Match</span>
                <span className="font-medium text-gray-700">{score.skills_match}%</span>
              </div>
            )}
            {score.location_match !== undefined && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Location Match</span>
                <span className="font-medium text-gray-700">{score.location_match}%</span>
              </div>
            )}
            {score.experience_match !== undefined && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Experience Match</span>
                <span className="font-medium text-gray-700">{score.experience_match}%</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
