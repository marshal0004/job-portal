import { useState } from 'react';
import { careerAPI } from '../../api/career';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { toast } from 'sonner';
import {
  Target, TrendingUp, CheckCircle2, XCircle, ArrowRight,
  Code2, Search, Lightbulb, BarChart3
} from 'lucide-react';

const POPULAR_ROLES = [
  'Software Engineer', 'Data Scientist', 'Product Manager',
  'UX Designer', 'DevOps Engineer', 'Frontend Developer',
  'Backend Developer', 'Full Stack Developer', 'Machine Learning Engineer',
  'Mobile Developer', 'Cloud Architect', 'Security Engineer',
];

export default function SkillGapPage() {
  const [targetRole, setTargetRole] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const analyze = async (role) => {
    if (!role.trim()) {
      toast.error('Please enter a target role');
      return;
    }
    setLoading(true);
    setTargetRole(role);
    try {
      const res = await careerAPI.getSkillGap(role);
      setResult(res.data);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not analyze skill gap');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900">Skill Gap Analysis</h1>
        <p className="text-gray-500 mt-1">Discover the skills you need to reach your target role</p>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-8">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && analyze(targetRole)}
              placeholder="Enter your target role (e.g. Software Engineer)"
              className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-400 focus:border-transparent outline-none"
            />
          </div>
          <button
            onClick={() => analyze(targetRole)}
            disabled={loading}
            className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? <LoadingSpinner size="sm" /> : <Target className="w-4 h-4" />}
            Analyze
          </button>
        </div>

        {/* Popular Roles */}
        <div className="mt-4">
          <p className="text-xs text-gray-400 mb-2">Popular roles:</p>
          <div className="flex flex-wrap gap-2">
            {POPULAR_ROLES.map(role => (
              <button
                key={role}
                onClick={() => analyze(role)}
                className="px-3 py-1 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-700 rounded-lg text-xs font-medium transition-colors border border-gray-200 hover:border-indigo-200"
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {result && (
        <>
          {/* Match Score */}
          <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Skill Match for {result.target_role}</h2>
                <p className="text-sm text-gray-500">{result.matching_skills.length} of {result.required_skills.length} skills matched</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-extrabold text-indigo-600">{Math.round(result.match_percentage)}%</div>
                <div className="text-xs text-gray-400">Match</div>
              </div>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full transition-all duration-700"
                style={{ width: `${result.match_percentage}%` }}
              />
            </div>
          </div>

          {/* Skills Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Matching Skills */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="font-bold text-emerald-700 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" /> Skills You Have ({result.matching_skills.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {result.matching_skills.map(skill => (
                  <span key={skill} className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium border border-emerald-100">
                    {skill}
                  </span>
                ))}
                {result.matching_skills.length === 0 && (
                  <p className="text-sm text-gray-400">No matching skills found yet</p>
                )}
              </div>
            </div>

            {/* Missing Skills */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="font-bold text-red-600 mb-3 flex items-center gap-2">
                <XCircle className="w-5 h-5" /> Skills to Develop ({result.missing_skills.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {result.missing_skills.map(skill => (
                  <span key={skill} className="px-3 py-1 bg-red-50 text-red-700 rounded-lg text-sm font-medium border border-red-100">
                    {skill}
                  </span>
                ))}
                {result.missing_skills.length === 0 && (
                  <p className="text-sm text-gray-400">You have all the required skills!</p>
                )}
              </div>
            </div>
          </div>

          {/* Suggestions */}
          {result.suggestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-yellow-500" /> Learning Suggestions
              </h3>
              <div className="space-y-2">
                {result.suggestions.map((s, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                    <ArrowRight className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                    <span className="text-sm text-blue-800">{s}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
