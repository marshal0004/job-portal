import { useState, useEffect } from 'react';
import { careerAPI } from '../../api/career';
import { useAuth } from '../../hooks/useAuth';
import { TrendingUp } from 'lucide-react';

export default function JobFitScore({ jobId }) {
  const { isAuthenticated, userRole } = useAuth();
  const [fit, setFit] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'JOB_SEEKER' || !jobId) {
      setLoading(false);
      return;
    }
    careerAPI.getJobFitScore(jobId)
      .then(res => setFit(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated, userRole, jobId]);

  if (loading || !fit) return null;

  const score = Math.round(fit.overall_score);
  const getColor = (s) => s >= 70 ? 'text-emerald-600' : s >= 40 ? 'text-yellow-600' : 'text-red-600';
  const getRing = (s) => s >= 70 ? 'stroke-emerald-500' : s >= 40 ? 'stroke-yellow-500' : 'stroke-red-500';

  return (
    <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-4 border border-indigo-100">
      <div className="flex items-center gap-4">
        <div className="relative">
          <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" className="stroke-gray-200" strokeWidth="5" />
            <circle cx="32" cy="32" r="28" fill="none" className={getRing(score)} strokeWidth="5"
              strokeDasharray={`${score * 1.76} 176`} strokeLinecap="round" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-lg font-extrabold ${getColor(score)}`}>{score}%</span>
          </div>
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-gray-900 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-indigo-600" /> Job Fit Score
          </h4>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Skills</span>
              <span className={`font-medium ${getColor(fit.skill_match)}`}>{Math.round(fit.skill_match)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Location</span>
              <span className={`font-medium ${getColor(fit.location_match)}`}>{Math.round(fit.location_match)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Experience</span>
              <span className={`font-medium ${getColor(fit.experience_match)}`}>{Math.round(fit.experience_match)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Salary</span>
              <span className={`font-medium ${getColor(fit.salary_match)}`}>{Math.round(fit.salary_match)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
