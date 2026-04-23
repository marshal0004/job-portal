import { useState, useEffect } from 'react';
import { careerAPI } from '../../api/career';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { toast } from 'sonner';
import {
  FileText, CheckCircle2, AlertCircle, TrendingUp, Award,
  User, BookOpen, Code2, Briefcase, Upload, ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ResumeScorePage() {
  const [score, setScore] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    careerAPI.getResumeScore()
      .then(res => setScore(res.data))
      .catch(() => toast.error('Could not load resume score'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  const overallScore = score?.overall_score || 0;
  const breakdown = score?.breakdown || {};
  const suggestions = score?.suggestions || [];

  const getScoreColor = (s) => {
    if (s >= 80) return 'text-emerald-600';
    if (s >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreRing = (s) => {
    if (s >= 80) return 'stroke-emerald-500';
    if (s >= 60) return 'stroke-yellow-500';
    return 'stroke-red-500';
  };

  const categoryIcons = {
    contact_info: User,
    summary: BookOpen,
    experience: Briefcase,
    education: Award,
    skills: Code2,
    resume_file: FileText,
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900">Resume Score</h1>
        <p className="text-gray-500 mt-1">Analyze your profile strength and get improvement suggestions</p>
      </div>

      {/* Overall Score Circle */}
      <div className="bg-white rounded-2xl border border-gray-100 p-8 mb-8 text-center">
        <div className="relative inline-block mb-4">
          <svg className="w-40 h-40 transform -rotate-90" viewBox="0 0 160 160">
            <circle cx="80" cy="80" r="70" fill="none" className="stroke-gray-100" strokeWidth="10" />
            <circle cx="80" cy="80" r="70" fill="none" className={getScoreRing(overallScore)} strokeWidth="10"
              strokeDasharray={`${overallScore * 4.4} 440`} strokeLinecap="round" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div>
              <span className={`text-4xl font-extrabold ${getScoreColor(overallScore)}`}>{overallScore}</span>
              <span className="text-lg text-gray-400">/100</span>
            </div>
          </div>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">
          {overallScore >= 80 ? 'Excellent Profile!' : overallScore >= 60 ? 'Good Profile' : 'Needs Improvement'}
        </h2>
        <p className="text-gray-500 text-sm">
          {overallScore >= 80 ? 'Your profile is strong and well-optimized for job applications.' :
           overallScore >= 60 ? 'Your profile is solid but has room for improvement.' :
           'Your profile needs attention to attract more employers.'}
        </p>
      </div>

      {/* Breakdown */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-8">
        <h3 className="font-bold text-gray-900 mb-4">Score Breakdown</h3>
        <div className="space-y-4">
          {Object.entries(breakdown).map(([key, val]) => {
            const Icon = categoryIcons[key] || FileText;
            const pct = val.max > 0 ? Math.round((val.score / val.max) * 100) : 0;
            const labels = {
              contact_info: 'Contact Information',
              summary: 'Professional Summary',
              experience: 'Work Experience',
              education: 'Education',
              skills: 'Skills',
              resume_file: 'Resume File & Completeness',
            };
            return (
              <div key={key}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 text-sm">
                    <Icon className="w-4 h-4 text-indigo-500" />
                    <span className="font-medium text-gray-700">{labels[key] || key}</span>
                  </div>
                  <span className={`text-sm font-bold ${getScoreColor(pct)}`}>{val.score}/{val.max}</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-8">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" /> Improvement Suggestions
          </h3>
          <div className="space-y-3">
            {suggestions.map((s, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <span className="text-sm text-amber-800">{s}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link to="/seeker/profile" className="flex items-center gap-3 p-4 bg-indigo-50 rounded-xl border border-indigo-100 hover:shadow-md transition-shadow group">
          <Upload className="w-6 h-6 text-indigo-600" />
          <div className="flex-1">
            <p className="font-semibold text-indigo-900">Update Profile</p>
            <p className="text-xs text-indigo-600">Add missing information to improve your score</p>
          </div>
          <ArrowRight className="w-4 h-4 text-indigo-400 group-hover:translate-x-1 transition-transform" />
        </Link>
        <Link to="/seeker/skill-gap" className="flex items-center gap-3 p-4 bg-purple-50 rounded-xl border border-purple-100 hover:shadow-md transition-shadow group">
          <Code2 className="w-6 h-6 text-purple-600" />
          <div className="flex-1">
            <p className="font-semibold text-purple-900">Skill Gap Analysis</p>
            <p className="text-xs text-purple-600">Find skills you need for your target role</p>
          </div>
          <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
