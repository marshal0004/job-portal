import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { careerAPI } from '../../api/career';
import useAuthStore from '../../store/authStore';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import {
  Target, CheckCircle2, XCircle, TrendingUp, Code2, ArrowRight,
  Briefcase, BookOpen, Lightbulb, Search, GraduationCap, FileText,
  ChevronRight, Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

const POPULAR_ROLES = [
  'Software Engineer',
  'Data Scientist',
  'Product Manager',
  'UX Designer',
  'DevOps Engineer',
  'Frontend Developer',
  'Backend Developer',
  'Machine Learning Engineer',
  'Full Stack Developer',
  'Cloud Architect',
];

export default function SkillGapPage() {
  const [targetRole, setTargetRole] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [gapData, setGapData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [careerSuggestions, setCareerSuggestions] = useState([]);

  const filteredRoles = POPULAR_ROLES.filter(role =>
    role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    careerAPI.getCareerSuggestions()
      .then((res) => setCareerSuggestions(res.data.items || res.data || []))
      .catch(() => setCareerSuggestions([]));
  }, []);

  const handleAnalyze = async (role) => {
    if (!role) {
      toast.error('Please select a target role');
      return;
    }
    setTargetRole(role);
    setSearchQuery(role);
    setShowRoleDropdown(false);
    setLoading(true);
    try {
      const res = await careerAPI.getSkillGap(role);
      setGapData(res.data);
    } catch {
      setGapData(null);
      toast.error('Failed to analyze skill gap');
    } finally {
      setLoading(false);
    }
  };

  const currentSkills = gapData?.current_skills || gapData?.user_skills || [];
  const requiredSkills = gapData?.required_skills || [];
  const matchingSkills = gapData?.matching_skills || [];
  const missingSkills = gapData?.missing_skills || gapData?.gap_skills || [];
  const resources = gapData?.learning_resources || gapData?.resources || [];
  const matchPercentage = gapData?.match_percentage || gapData?.match_score || 0;
  const suggestedPaths = gapData?.career_paths || careerSuggestions;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <nav className="sticky top-20 space-y-1">
            <Link to="/dashboard" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <Briefcase className="h-4 w-4" /> Dashboard
            </Link>
            <Link to="/seeker/resume-score" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <FileText className="h-4 w-4" /> Resume Score
            </Link>
            <Link to="/seeker/saved" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <FileText className="h-4 w-4" /> Saved Jobs
            </Link>
          </nav>
        </aside>

        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Skill Gap Analysis</h1>
            <p className="text-gray-500 mt-1">Identify skills you need to reach your target role and get learning recommendations</p>
          </div>

          {/* Target Role Selector */}
          <Card>
            <CardContent>
              <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Target className="w-5 h-5 text-indigo-600" /> Select Your Target Role
              </h2>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowRoleDropdown(true);
                  }}
                  onFocus={() => setShowRoleDropdown(true)}
                  placeholder="Search for a role (e.g. Software Engineer)"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base"
                  autoComplete="off"
                />
                {showRoleDropdown && filteredRoles.length > 0 && (
                  <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-30 max-h-64 overflow-y-auto">
                    {filteredRoles.map((role) => (
                      <button
                        key={role}
                        onClick={() => handleAnalyze(role)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-indigo-50 transition-colors text-left text-sm font-medium text-gray-700"
                      >
                        <Briefcase className="w-4 h-4 text-gray-400" />
                        {role}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {POPULAR_ROLES.slice(0, 5).map((role) => (
                  <button
                    key={role}
                    onClick={() => handleAnalyze(role)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      targetRole === role
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <PageLoader />
          ) : !gapData ? (
            <EmptyState
              icon={Target}
              title="Select a target role"
              description="Choose a role above to analyze your skill gaps and get personalized recommendations."
            />
          ) : (
            <>
              {/* Match Overview */}
              <Card>
                <CardContent>
                  <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="relative w-28 h-28 flex-shrink-0">
                      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112">
                        <circle cx="56" cy="56" r="48" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                        <circle
                          cx="56" cy="56" r="48" fill="none"
                          stroke={matchPercentage >= 70 ? '#059669' : matchPercentage >= 40 ? '#4f46e5' : '#ef4444'}
                          strokeWidth="8"
                          strokeDasharray={2 * Math.PI * 48}
                          strokeDashoffset={2 * Math.PI * 48 - (matchPercentage / 100) * 2 * Math.PI * 48}
                          strokeLinecap="round"
                          className="transition-all duration-700"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-extrabold text-gray-900">{matchPercentage}%</span>
                        <span className="text-[10px] text-gray-400">match</span>
                      </div>
                    </div>
                    <div className="flex-1 text-center md:text-left">
                      <h2 className="text-xl font-bold text-gray-900 mb-1">
                        {targetRole} — Skill Match
                      </h2>
                      <p className="text-sm text-gray-500 mb-3">
                        You have {matchingSkills.length} of {requiredSkills.length} required skills for this role.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {matchingSkills.length > 0 && (
                          <Badge variant="success"><CheckCircle2 className="w-3 h-3 mr-1" />{matchingSkills.length} Matching</Badge>
                        )}
                        {missingSkills.length > 0 && (
                          <Badge variant="danger"><XCircle className="w-3 h-3 mr-1" />{missingSkills.length} Missing</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Skills Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Matching Skills */}
                <Card>
                  <CardContent>
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Skills You Have
                    </h3>
                    {matchingSkills.length === 0 ? (
                      <p className="text-sm text-gray-400">No matching skills found</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {matchingSkills.map((skill, i) => (
                          <span key={i} className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium border border-emerald-100">
                            <CheckCircle2 className="w-3 h-3 inline mr-1" />{typeof skill === 'string' ? skill : skill.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Missing Skills */}
                <Card>
                  <CardContent>
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <XCircle className="w-5 h-5 text-red-500" /> Skills to Develop
                    </h3>
                    {missingSkills.length === 0 ? (
                      <p className="text-sm text-gray-400">You have all required skills!</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {missingSkills.map((skill, i) => (
                          <span key={i} className="px-3 py-1.5 bg-red-50 text-red-700 rounded-lg text-sm font-medium border border-red-100">
                            <XCircle className="w-3 h-3 inline mr-1" />{typeof skill === 'string' ? skill : skill.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Full Required Skills List */}
              {requiredSkills.length > 0 && (
                <Card>
                  <CardContent>
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Code2 className="w-5 h-5 text-indigo-600" /> All Required Skills for {targetRole}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {requiredSkills.map((skill, i) => {
                        const skillName = typeof skill === 'string' ? skill : skill.name;
                        const isMatching = matchingSkills.some(s =>
                          (typeof s === 'string' ? s : s.name).toLowerCase() === skillName.toLowerCase()
                        );
                        return (
                          <span
                            key={i}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                              isMatching
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                : 'bg-red-50 text-red-700 border border-red-100'
                            }`}
                          >
                            {isMatching ? <CheckCircle2 className="w-3 h-3 inline mr-1" /> : <XCircle className="w-3 h-3 inline mr-1" />}
                            {skillName}
                          </span>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Learning Resources */}
              {resources.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-indigo-600" /> Suggested Learning Resources
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {resources.map((resource, i) => (
                      <Card key={i}>
                        <CardContent>
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                              <GraduationCap className="w-5 h-5 text-indigo-600" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-semibold text-gray-900 text-sm">
                                {typeof resource === 'string' ? resource : resource.title || resource.name}
                              </h4>
                              {typeof resource === 'object' && resource.description && (
                                <p className="text-xs text-gray-500 mt-1">{resource.description}</p>
                              )}
                              {typeof resource === 'object' && resource.url && (
                                <a href={resource.url} target="_blank" rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 mt-2 font-medium">
                                  Learn more <ArrowRight className="w-3 h-3" />
                                </a>
                              )}
                              {typeof resource === 'object' && resource.skill && (
                                <Badge className="mt-2">{resource.skill}</Badge>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Career Path Suggestions */}
              {suggestedPaths.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600" /> Career Path Suggestions
                  </h2>
                  <div className="flex gap-4 overflow-x-auto pb-2">
                    {suggestedPaths.slice(0, 5).map((path) => (
                      <Link
                        key={path.id}
                        to={`/career-paths`}
                        className="flex-shrink-0 w-64 bg-white border border-gray-100 rounded-xl p-4 hover:shadow-md hover:border-indigo-100 transition-all group"
                      >
                        <h3 className="font-semibold text-gray-900 text-sm group-hover:text-indigo-600 transition-colors">
                          {path.title}
                        </h3>
                        {path.salary_range && (
                          <p className="text-xs text-emerald-600 mt-1">{path.salary_range}</p>
                        )}
                        <div className="flex items-center gap-1 mt-2 text-xs text-indigo-600 font-medium">
                          Explore <ChevronRight className="w-3 h-3" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* CTA */}
              <div className="flex flex-wrap gap-3">
                <Link to="/seeker/resume-score">
                  <Button variant="outline" className="inline-flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Check Resume Score
                  </Button>
                </Link>
                <Link to="/career-paths">
                  <Button variant="outline" className="inline-flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" /> Explore Career Paths
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
