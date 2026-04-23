import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { careerAPI } from '../../api/career';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { useAuth } from '../../hooks/useAuth';
import {
  TrendingUp, DollarSign, GraduationCap, ChevronRight, MapPin,
  Code2, Database, Palette, Megaphone, BarChart3, Cloud, Target,
  Briefcase, Star, ArrowRight, Sparkles, CheckCircle2
} from 'lucide-react';

const CATEGORIES = [
  { value: '', label: 'All Categories', icon: Briefcase },
  { value: 'Technology', label: 'Technology', icon: Code2 },
  { value: 'Data Science', label: 'Data Science', icon: Database },
  { value: 'Design', label: 'Design', icon: Palette },
  { value: 'Marketing', label: 'Marketing', icon: Megaphone },
  { value: 'Finance', label: 'Finance', icon: BarChart3 },
  { value: 'DevOps', label: 'DevOps', icon: Cloud },
  { value: 'Product', label: 'Product', icon: Target },
  { value: 'Support', label: 'Support', icon: Briefcase },
];

const GROWTH_COLORS = { HIGH: 'bg-emerald-50 text-emerald-700', MEDIUM: 'bg-yellow-50 text-yellow-700', LOW: 'bg-red-50 text-red-700' };

export default function CareerPathsPage() {
  const { isAuthenticated, userRole } = useAuth();
  const [paths, setPaths] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    setLoading(true);
    careerAPI.getCareerPaths({ category: category || undefined, page, page_size: 12 })
      .then(res => {
        setPaths(res.data.items || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [category, page]);

  useEffect(() => {
    if (isAuthenticated && userRole === 'JOB_SEEKER') {
      careerAPI.getCareerSuggestions()
        .then(res => setSuggestions(res.data.suggestions || []))
        .catch(() => {});
    }
  }, [isAuthenticated, userRole]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="text-center mb-10">
        <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
          <TrendingUp className="w-4 h-4" /> CAREER EXPLORATION
        </span>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">Career Paths</h1>
        <p className="text-gray-500 max-w-2xl mx-auto">
          Explore career paths, understand salary ranges, required skills, and growth outlook to make informed career decisions.
        </p>
      </div>

      {/* Suggestions for seekers */}
      {suggestions.length > 0 && (
        <div className="mb-10 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-2xl p-6 border border-indigo-100">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" /> Suggested for You
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {suggestions.slice(0, 3).map(path => (
              <div key={path.id} className="bg-white rounded-xl p-4 border border-indigo-100 hover:shadow-md transition-shadow">
                <h3 className="font-semibold text-gray-900 mb-1">{path.title}</h3>
                <p className="text-sm text-gray-500 mb-2 line-clamp-2">{path.description}</p>
                <div className="flex items-center justify-between">
                  {path.avg_salary_min && (
                    <span className="text-xs text-emerald-700 font-medium">
                      ${Math.round(path.avg_salary_min / 1000)}K - ${Math.round(path.avg_salary_max / 1000)}K
                    </span>
                  )}
                  {path.match_score > 0 && (
                    <span className="text-xs text-indigo-600 font-medium">{Math.round(path.match_score * 100)}% match</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 justify-center">
        {CATEGORIES.map(cat => (
          <button
            key={cat.value}
            onClick={() => { setCategory(cat.value); setPage(1); }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              category === cat.value
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-indigo-200 hover:text-indigo-600'
            }`}
          >
            <cat.icon className="w-4 h-4" />
            {cat.label}
          </button>
        ))}
      </div>

      {/* Career Paths Grid */}
      {loading ? (
        <LoadingSpinner />
      ) : paths.length === 0 ? (
        <EmptyState icon={Briefcase} title="No career paths found" description="Try selecting a different category." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paths.map(path => (
            <CareerPathCard
              key={path.id}
              path={path}
              expanded={expandedId === path.id}
              onToggle={() => setExpandedId(expandedId === path.id ? null : path.id)}
            />
          ))}
        </div>
      )}

      {pages > 1 && <Pagination page={page} pages={pages} onChange={setPage} />}
    </div>
  );
}

function CareerPathCard({ path, expanded, onToggle }) {
  const skills = (() => {
    try { return JSON.parse(path.skills_required || '[]'); } catch { return []; }
  })();
  const milestones = (() => {
    try { return JSON.parse(path.milestones || '[]'); } catch { return []; }
  })();
  const relatedRoles = (() => {
    try { return JSON.parse(path.related_roles || '[]'); } catch { return []; }
  })();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-lg hover:border-indigo-100 transition-all">
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-bold text-gray-900 text-lg">{path.title}</h3>
        {path.growth_outlook && (
          <span className={`px-2 py-0.5 rounded-md text-xs font-medium shrink-0 ${GROWTH_COLORS[path.growth_outlook] || 'bg-gray-50 text-gray-600'}`}>
            {path.growth_outlook} Growth
          </span>
        )}
      </div>

      <p className="text-gray-500 text-sm mb-4 line-clamp-3">{path.description}</p>

      {/* Salary Range */}
      {path.avg_salary_min && (
        <div className="flex items-center gap-2 mb-3">
          <DollarSign className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-medium text-emerald-700">
            ${path.avg_salary_min.toLocaleString()} - ${path.avg_salary_max.toLocaleString()}
          </span>
        </div>
      )}

      {/* Education */}
      {path.education_required && (
        <div className="flex items-center gap-2 mb-3">
          <GraduationCap className="w-4 h-4 text-blue-600" />
          <span className="text-sm text-gray-600">{path.education_required}</span>
        </div>
      )}

      {/* Skills */}
      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {skills.slice(0, 5).map(skill => (
            <span key={skill} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs font-medium">{skill}</span>
          ))}
          {skills.length > 5 && (
            <span className="px-2 py-0.5 bg-gray-50 text-gray-500 rounded text-xs">+{skills.length - 5}</span>
          )}
        </div>
      )}

      <button onClick={onToggle} className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium">
        {expanded ? 'Show Less' : 'View Milestones & Related Roles'}
        <ChevronRight className={`w-4 h-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
          {milestones.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Career Milestones</h4>
              <div className="space-y-2">
                {milestones.map((ms, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold shrink-0">{i + 1}</div>
                    <div className="flex-1">
                      <span className="font-medium text-gray-900">{ms.title}</span>
                      <span className="text-gray-400 mx-1">&middot;</span>
                      <span className="text-gray-500">{ms.year} years</span>
                    </div>
                    <span className="text-emerald-600 font-medium text-xs">{ms.salary_range}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {relatedRoles.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Related Roles</h4>
              <div className="flex flex-wrap gap-1.5">
                {relatedRoles.map(role => (
                  <span key={role} className="px-2 py-0.5 bg-gray-50 text-gray-600 rounded text-xs">{role}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
