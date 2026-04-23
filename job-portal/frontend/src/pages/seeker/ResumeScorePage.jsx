import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { careerAPI } from '../../api/career';
import useAuthStore from '../../store/authStore';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import {
  Award, FileText, User, Briefcase, GraduationCap, Code2,
  Sparkles, Upload, CheckCircle2, AlertTriangle, ChevronRight,
  ArrowRight, Target, Lightbulb,
} from 'lucide-react';
import { toast } from 'sonner';

const CATEGORY_ICONS = {
  contact_info: User,
  summary: FileText,
  experience: Briefcase,
  education: GraduationCap,
  skills: Code2,
  formatting: Sparkles,
};

const CATEGORY_LABELS = {
  contact_info: 'Contact Info',
  summary: 'Summary',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  formatting: 'Formatting',
};

const CATEGORY_COLORS = {
  contact_info: 'bg-blue-50 text-blue-600',
  summary: 'bg-purple-50 text-purple-600',
  experience: 'bg-emerald-50 text-emerald-600',
  education: 'bg-amber-50 text-amber-600',
  skills: 'bg-indigo-50 text-indigo-600',
  formatting: 'bg-pink-50 text-pink-600',
};

function CircularProgress({ score, size = 160 }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const getScoreColor = (s) => {
    if (s >= 80) return { stroke: '#059669', text: 'text-emerald-600', label: 'Excellent' };
    if (s >= 60) return { stroke: '#4f46e5', text: 'text-indigo-600', label: 'Good' };
    if (s >= 40) return { stroke: '#d97706', text: 'text-yellow-600', label: 'Fair' };
    return { stroke: '#ef4444', text: 'text-red-500', label: 'Needs Work' };
  };

  const colorInfo = getScoreColor(score);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth="10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colorInfo.stroke}
          strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-4xl font-extrabold ${colorInfo.text}`}>{score}</span>
        <span className="text-xs text-gray-400 font-medium">out of 100</span>
        <span className={`text-xs font-semibold mt-1 ${colorInfo.text}`}>{colorInfo.label}</span>
      </div>
    </div>
  );
}

export default function ResumeScorePage() {
  const { user } = useAuthStore();
  const [scoreData, setScoreData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    careerAPI.getResumeScore()
      .then((res) => setScoreData(res.data))
      .catch(() => setScoreData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const overallScore = scoreData?.overall_score ?? scoreData?.score ?? 0;
  const categories = scoreData?.categories || scoreData?.breakdown || [];
  const suggestions = scoreData?.suggestions || [];
  const skillsToAdd = scoreData?.skills_to_add || [];
  const hasResume = scoreData?.has_resume ?? (overallScore > 0);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <nav className="sticky top-20 space-y-1">
            <Link to="/dashboard" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <Briefcase className="h-4 w-4" /> Dashboard
            </Link>
            <Link to="/seeker/skill-gap" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <Target className="h-4 w-4" /> Skill Gap Analysis
            </Link>
            <Link to="/seeker/saved" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <FileText className="h-4 w-4" /> Saved Jobs
            </Link>
          </nav>
        </aside>

        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Resume Score</h1>
            <p className="text-gray-500 mt-1">Analyze and improve your resume to stand out to employers</p>
          </div>

          {!hasResume ? (
            /* No resume uploaded */
            <Card>
              <CardContent className="text-center py-16">
                <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                  <Upload className="w-10 h-10 text-indigo-400" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">Upload Your Resume</h2>
                <p className="text-gray-500 max-w-md mx-auto mb-6">
                  Upload your resume to get a detailed score with personalized suggestions for improvement.
                </p>
                <Link to="/seeker/profile">
                  <Button size="lg" className="inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" /> Upload Resume
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Overall Score */}
              <Card>
                <CardContent className="flex flex-col md:flex-row items-center gap-8 py-8">
                  <div className="flex-shrink-0">
                    <CircularProgress score={overallScore} />
                  </div>
                  <div className="flex-1 text-center md:text-left">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">
                      Your Resume Score: {overallScore}/100
                    </h2>
                    <p className="text-gray-500 text-sm mb-4">
                      {overallScore >= 80
                        ? 'Great job! Your resume is well-optimized. Minor tweaks could make it even better.'
                        : overallScore >= 60
                        ? 'Your resume is good but has room for improvement. Check the suggestions below.'
                        : 'Your resume needs significant improvements. Follow the suggestions to boost your score.'}
                    </p>
                    <div className="flex flex-wrap justify-center md:justify-start gap-2">
                      {overallScore >= 80 && (
                        <Badge variant="success"><CheckCircle2 className="w-3 h-3 mr-1" /> ATS Friendly</Badge>
                      )}
                      {overallScore >= 60 && (
                        <Badge variant="info"><Sparkles className="w-3 h-3 mr-1" /> Good Structure</Badge>
                      )}
                      {overallScore < 60 && (
                        <Badge variant="warning"><AlertTriangle className="w-3 h-3 mr-1" /> Needs Improvement</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Breakdown by Category */}
              {categories.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-600" /> Score Breakdown
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categories.map((cat, i) => {
                      const catKey = cat.category || cat.name || Object.keys(CATEGORY_LABELS)[i] || 'other';
                      const Icon = CATEGORY_ICONS[catKey] || FileText;
                      const label = CATEGORY_LABELS[catKey] || catKey.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                      const color = CATEGORY_COLORS[catKey] || 'bg-gray-50 text-gray-600';
                      const catScore = cat.score || cat.value || 0;

                      return (
                        <Card key={i}>
                          <CardContent>
                            <div className="flex items-center gap-3 mb-3">
                              <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
                                <Icon className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-gray-900">{label}</h3>
                              </div>
                              <span className={`text-lg font-bold ${catScore >= 70 ? 'text-emerald-600' : catScore >= 40 ? 'text-yellow-600' : 'text-red-500'}`}>
                                {catScore}%
                              </span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${catScore >= 70 ? 'bg-emerald-500' : catScore >= 40 ? 'bg-yellow-500' : 'bg-red-400'}`}
                                style={{ width: `${catScore}%` }}
                              />
                            </div>
                            {cat.feedback && (
                              <p className="text-xs text-gray-500 mt-2">{cat.feedback}</p>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Suggestions */}
              {suggestions.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Lightbulb className="w-5 h-5 text-yellow-500" /> Suggestions for Improvement
                  </h2>
                  <Card>
                    <CardContent>
                      <ul className="space-y-3">
                        {suggestions.map((suggestion, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center shrink-0 mt-0.5">
                              <span className="text-indigo-600 text-xs font-bold">{i + 1}</span>
                            </div>
                            <p className="text-sm text-gray-700">{typeof suggestion === 'string' ? suggestion : suggestion.text || suggestion.message}</p>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Skills to Add */}
              {skillsToAdd.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-indigo-600" /> Skills to Add
                  </h2>
                  <Card>
                    <CardContent>
                      <p className="text-sm text-gray-500 mb-3">Consider adding these skills to your resume to improve your match rate:</p>
                      <div className="flex flex-wrap gap-2">
                        {skillsToAdd.map((skill, i) => (
                          <span key={i} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium">
                            {typeof skill === 'string' ? skill : skill.name}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* CTA */}
              <div className="flex flex-wrap gap-3">
                <Link to="/seeker/profile">
                  <Button className="inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" /> Update Resume
                  </Button>
                </Link>
                <Link to="/seeker/skill-gap">
                  <Button variant="outline" className="inline-flex items-center gap-2">
                    <Target className="w-4 h-4" /> Skill Gap Analysis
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
