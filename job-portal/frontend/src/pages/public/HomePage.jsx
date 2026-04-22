import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import {
  Search, Briefcase, Users, TrendingUp, ArrowRight, MapPin, DollarSign,
  Clock, Star, Zap, Globe, ChevronRight, Building2, GraduationCap,
  Heart, Rocket, Shield, Award, Sparkles, Target, BarChart3, Laptop,
  Code2, Palette, Database, Cloud, LineChart, Megaphone, PenTool,
  Headphones, Cpu, ChevronLeft, CheckCircle2, Play
} from 'lucide-react';
import { formatSalary, formatLocation, formatRelativeDate, formatEmploymentType } from '../../utils/formatters';

/* ───────────────────── Animated Counter Hook ───────────────────── */
function useCountUp(end, duration = 2000, startOnMount = true) {
  const [count, setCount] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    if (!startOnMount) return;
    let start = 0;
    const startTime = performance.now();
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * end));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [end, duration, startOnMount]);

  return count;
}

/* ───────────────────── Typing Animation Hook ───────────────────── */
function useTypingEffect(words, typingSpeed = 100, deletingSpeed = 50, pauseTime = 2000) {
  const [text, setText] = useState('');
  const [wordIndex, setWordIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentWord = words[wordIndex];
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        setText(currentWord.slice(0, text.length + 1));
        if (text === currentWord) {
          setTimeout(() => setIsDeleting(true), pauseTime);
          return;
        }
      } else {
        setText(currentWord.slice(0, text.length - 1));
        if (text === '') {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % words.length);
        }
      }
    }, isDeleting ? deletingSpeed : typingSpeed);
    return () => clearTimeout(timeout);
  }, [text, wordIndex, isDeleting, words, typingSpeed, deletingSpeed, pauseTime]);

  return text;
}

/* ───────────────────── Skill Tag Data ───────────────────── */
const TRENDING_SKILLS = [
  { name: 'React', icon: Code2, color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { name: 'Python', icon: Cpu, color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  { name: 'AWS', icon: Cloud, color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { name: 'Data Science', icon: LineChart, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { name: 'UI/UX', icon: Palette, color: 'bg-pink-50 text-pink-700 border-pink-200' },
  { name: 'DevOps', icon: Database, color: 'bg-green-50 text-green-700 border-green-200' },
  { name: 'Marketing', icon: Megaphone, color: 'bg-red-50 text-red-700 border-red-200' },
  { name: 'Figma', icon: PenTool, color: 'bg-violet-50 text-violet-700 border-violet-200' },
];

const JOB_CATEGORIES = [
  { name: 'Technology', icon: Laptop, count: '2.5K+', color: 'from-blue-500 to-cyan-400', bg: 'bg-blue-50' },
  { name: 'Data Science', icon: LineChart, count: '1.2K+', color: 'from-purple-500 to-pink-400', bg: 'bg-purple-50' },
  { name: 'Design', icon: Palette, count: '800+', color: 'from-pink-500 to-rose-400', bg: 'bg-pink-50' },
  { name: 'Marketing', icon: Megaphone, count: '600+', color: 'from-orange-500 to-amber-400', bg: 'bg-orange-50' },
  { name: 'Finance', icon: BarChart3, count: '950+', color: 'from-green-500 to-emerald-400', bg: 'bg-green-50' },
  { name: 'Support', icon: Headphones, count: '400+', color: 'from-teal-500 to-cyan-400', bg: 'bg-teal-50' },
];

const TESTIMONIALS = [
  {
    name: 'Sarah Chen',
    role: 'Software Engineer at Google',
    text: 'JobPortal helped me land my dream role at Google. The application process was seamless and the job matching algorithm was incredibly accurate.',
    avatar: 'SC',
    rating: 5,
  },
  {
    name: 'Michael Torres',
    role: 'Product Manager at Stripe',
    text: 'As a hiring manager, JobPortal has been a game-changer. We found exceptional candidates within the first week of posting our role.',
    avatar: 'MT',
    rating: 5,
  },
  {
    name: 'Priya Sharma',
    role: 'Data Scientist at Netflix',
    text: 'The skill-based matching feature is brilliant. I received relevant job recommendations that actually matched my expertise and career goals.',
    avatar: 'PS',
    rating: 5,
  },
];

const TRUSTED_COMPANIES = [
  'Google', 'Microsoft', 'Amazon', 'Meta', 'Apple', 'Netflix',
  'Stripe', 'Spotify', 'Airbnb', 'Uber'
];

const HOW_IT_WORKS_SEEKER = [
  { step: '01', title: 'Create Your Profile', desc: 'Sign up and build a comprehensive profile highlighting your skills, experience, and career preferences.', icon: GraduationCap },
  { step: '02', title: 'Discover Opportunities', desc: 'Browse through thousands of curated job listings matched to your profile and career aspirations.', icon: Target },
  { step: '03', title: 'Apply with Ease', desc: 'Submit applications in one click with your saved profile. Track every application in real-time.', icon: Rocket },
];

const HOW_IT_WORKS_EMPLOYER = [
  { step: '01', title: 'Post Your Job', desc: 'Create detailed job listings with custom requirements, salary ranges, and company culture details.', icon: Building2 },
  { step: '02', title: 'Review Candidates', desc: 'Receive curated applications, manage candidates with a powerful ATS, and collaborate with your team.', icon: Users },
  { step: '03', title: 'Hire the Best', desc: 'Make data-driven hiring decisions with analytics, scorecards, and seamless interview scheduling.', icon: Award },
];

/* ───────────────────── Animated Section Wrapper ───────────────────── */
function AnimatedSection({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ───────────────────── Hero Section ───────────────────── */
function HeroSection() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const typedText = useTypingEffect([
    'Dream Job',
    'Next Career',
    'Perfect Role',
    'Dream Team',
  ]);
  const jobsCount = useCountUp(10000);
  const companiesCount = useCountUp(5000);
  const seekersCount = useCountUp(50000);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (searchLocation) params.set('location', searchLocation);
    navigate(`/jobs?${params.toString()}`);
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-700 to-purple-800 text-white">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-300/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-24 md:pt-24 md:pb-32">
        {/* Badge */}
        <AnimatedSection className="text-center mb-6">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-sm font-medium">
            <Sparkles className="w-4 h-4 text-yellow-300" />
            #1 Job Platform — Trusted by 50K+ Professionals
          </span>
        </AnimatedSection>

        {/* Main heading */}
        <AnimatedSection delay={100} className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold mb-4 leading-tight tracking-tight">
            Find Your{' '}
            <span className="relative inline-block">
              <span className="relative z-10 bg-gradient-to-r from-yellow-200 via-yellow-300 to-amber-300 bg-clip-text text-transparent">
                {typedText}
              </span>
              <span className="absolute -bottom-1 left-0 w-full h-3 bg-yellow-400/30 rounded-full" />
            </span>
          </h1>
          <p className="text-lg md:text-xl text-blue-100 max-w-3xl mx-auto leading-relaxed">
            Discover opportunities that match your skills and ambitions.
            Connect with top employers worldwide and take the next step in your career.
          </p>
        </AnimatedSection>

        {/* Search bar */}
        <AnimatedSection delay={200} className="max-w-4xl mx-auto mb-12">
          <form onSubmit={handleSearch} className="bg-white/95 backdrop-blur-sm rounded-2xl p-2 shadow-2xl shadow-indigo-900/30 flex flex-col sm:flex-row gap-2">
            <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
              <Search className="w-5 h-5 text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="Job title, keyword, or company"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
              />
            </div>
            <div className="hidden sm:block w-px bg-gray-200 my-2" />
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
              <MapPin className="w-5 h-5 text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="City or Remote"
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
                className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
              />
            </div>
            <button
              type="submit"
              className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-blue-700 transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 shrink-0"
            >
              <Search className="w-4 h-4" />
              Search Jobs
            </button>
          </form>

          {/* Quick search tags */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-sm">
            <span className="text-blue-200">Popular:</span>
            {['Remote Jobs', 'React Developer', 'Data Scientist', 'Product Manager', 'UI Designer'].map(tag => (
              <button
                key={tag}
                onClick={() => navigate(`/jobs?q=${tag}`)}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full border border-white/20 transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        </AnimatedSection>

        {/* Live stats */}
        <AnimatedSection delay={300} className="grid grid-cols-3 gap-4 md:gap-8 max-w-2xl mx-auto text-center">
          {[
            { value: jobsCount.toLocaleString() + '+', label: 'Active Jobs', icon: Briefcase },
            { value: companiesCount.toLocaleString() + '+', label: 'Companies', icon: Building2 },
            { value: seekersCount.toLocaleString() + '+', label: 'Job Seekers', icon: Users },
          ].map((stat) => (
            <div key={stat.label} className="group">
              <div className="flex items-center justify-center gap-2 mb-1">
                <stat.icon className="w-5 h-5 text-blue-200" />
                <span className="text-2xl md:text-3xl font-extrabold">{stat.value}</span>
              </div>
              <span className="text-blue-200 text-sm">{stat.label}</span>
            </div>
          ))}
        </AnimatedSection>
      </div>

      {/* Wave divider */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
          <path d="M0 40L48 36C96 32 192 24 288 28C384 32 480 48 576 52C672 56 768 48 864 40C960 32 1056 24 1152 28C1248 32 1344 48 1392 56L1440 64V80H1392C1344 80 1248 80 1152 80C1056 80 960 80 864 80C768 80 672 80 576 80C480 80 384 80 288 80C192 80 96 80 48 80H0V40Z" fill="#f9fafb" />
        </svg>
      </div>
    </section>
  );
}

/* ───────────────────── Trusted Companies Marquee ───────────────────── */
function TrustedCompanies() {
  return (
    <AnimatedSection className="py-10 border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-center text-sm text-gray-400 font-medium mb-6 uppercase tracking-wider">
          Trusted by leading companies worldwide
        </p>
        <div className="flex items-center justify-center flex-wrap gap-8 md:gap-12">
          {TRUSTED_COMPANIES.map((company) => (
            <span key={company} className="text-xl md:text-2xl font-bold text-gray-300 hover:text-gray-400 transition-colors cursor-default select-none">
              {company}
            </span>
          ))}
        </div>
      </div>
    </AnimatedSection>
  );
}

/* ───────────────────── Job Categories ───────────────────── */
function JobCategoriesSection() {
  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="text-center mb-12">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <Sparkles className="w-4 h-4" /> EXPLORE OPPORTUNITIES
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            Browse by Category
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Explore job opportunities across different industries and find the perfect fit for your skills and interests.
          </p>
        </AnimatedSection>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {JOB_CATEGORIES.map((cat, i) => (
            <AnimatedSection key={cat.name} delay={i * 80}>
              <Link
                to={`/jobs?q=${cat.name}`}
                className="group block bg-white rounded-2xl p-5 border border-gray-100 hover:border-transparent hover:shadow-xl hover:shadow-indigo-100/50 transition-all duration-300 text-center"
              >
                <div className={`w-14 h-14 rounded-2xl ${cat.bg} flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform duration-300`}>
                  <cat.icon className={`w-7 h-7 bg-gradient-to-br ${cat.color} bg-clip-text`} style={{ color: 'inherit' }} />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1 text-sm">{cat.name}</h3>
                <span className="text-xs text-gray-400">{cat.count} jobs</span>
              </Link>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Featured Jobs Section ───────────────────── */
function FeaturedJobsSection() {
  const [featuredJobs, setFeaturedJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    jobsAPI.search({ page: 1, page_size: 6, sort: 'newest' })
      .then(res => setFeaturedJobs(res.data.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="flex items-end justify-between mb-10">
          <div>
            <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
              <Zap className="w-4 h-4" /> FEATURED OPENINGS
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900">
              Latest Job Opportunities
            </h2>
          </div>
          <Link to="/jobs" className="hidden sm:flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-semibold group">
            View all jobs
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </AnimatedSection>

        {loading ? (
          <LoadingSpinner />
        ) : featuredJobs.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">No jobs available right now. Check back soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredJobs.map((job, i) => (
              <AnimatedSection key={job.id} delay={i * 80}>
                <Link to={`/jobs/${job.id}`} className="group block h-full">
                  <div className="h-full bg-white border border-gray-100 rounded-2xl p-6 hover:shadow-xl hover:shadow-indigo-100/30 hover:border-indigo-100 transition-all duration-300">
                    {/* Top row: company + bookmark */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center text-indigo-700 font-bold text-sm">
                        {(job.company_name || 'C').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex items-center gap-1">
                        {job.remote_flag && (
                          <span className="px-2 py-0.5 bg-green-50 text-green-700 rounded-md text-xs font-medium border border-green-100">
                            Remote
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Job title */}
                    <h3 className="font-bold text-gray-900 mb-1 group-hover:text-indigo-600 transition-colors line-clamp-1">
                      {job.title}
                    </h3>
                    <p className="text-indigo-600 text-sm font-medium mb-3">
                      {job.company_name || 'Company'}
                    </p>

                    {/* Job meta */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {job.location && (
                        <span className="flex items-center gap-1 text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-md">
                          <MapPin className="w-3 h-3" />{formatLocation(job)}
                        </span>
                      )}
                      {(job.salary_min || job.salary_max) && (
                        <span className="flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md font-medium">
                          <DollarSign className="w-3 h-3" />{formatSalary(job.salary_min, job.salary_max)}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-md">
                        <Briefcase className="w-3 h-3" />{formatEmploymentType(job.employment_type)}
                      </span>
                    </div>

                    {/* Skills */}
                    {job.required_skills && (
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {JSON.parse(job.required_skills || '[]').slice(0, 3).map(skill => (
                          <span key={skill} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs font-medium">
                            {skill}
                          </span>
                        ))}
                        {JSON.parse(job.required_skills || '[]').length > 3 && (
                          <span className="px-2 py-0.5 bg-gray-50 text-gray-500 rounded text-xs">
                            +{JSON.parse(job.required_skills || '[]').length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Bottom row: time + apply */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <Clock className="w-3 h-3" />
                        {job.published_at ? formatRelativeDate(job.published_at) : 'Recently posted'}
                      </span>
                      <span className="text-xs text-indigo-600 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                        Apply <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              </AnimatedSection>
            ))}
          </div>
        )}

        <div className="text-center mt-8 sm:hidden">
          <Link to="/jobs" className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
            View All Jobs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Trending Skills ───────────────────── */
function TrendingSkillsSection() {
  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="text-center mb-10">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <TrendingUp className="w-4 h-4" /> TRENDING NOW
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            In-Demand Skills
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Stay ahead of the curve. Explore jobs in the fastest-growing skill areas.
          </p>
        </AnimatedSection>

        <div className="flex flex-wrap justify-center gap-3">
          {TRENDING_SKILLS.map((skill, i) => (
            <AnimatedSection key={skill.name} delay={i * 60}>
              <Link
                to={`/jobs?q=${skill.name}`}
                className={`group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border font-medium transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 ${skill.color}`}
              >
                <skill.icon className="w-4 h-4" />
                {skill.name}
                <ChevronRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
              </Link>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── How It Works ───────────────────── */
function HowItWorksSection() {
  const [activeTab, setActiveTab] = useState('seeker');

  const steps = activeTab === 'seeker' ? HOW_IT_WORKS_SEEKER : HOW_IT_WORKS_EMPLOYER;

  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="text-center mb-10">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <Rocket className="w-4 h-4" /> SIMPLE PROCESS
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            How It Works
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Get started in minutes. Our streamlined process makes job searching and hiring effortless.
          </p>
        </AnimatedSection>

        {/* Tabs */}
        <AnimatedSection delay={100} className="flex justify-center mb-12">
          <div className="inline-flex bg-gray-100 rounded-xl p-1">
            <button
              onClick={() => setActiveTab('seeker')}
              className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all ${
                activeTab === 'seeker'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              For Job Seekers
            </button>
            <button
              onClick={() => setActiveTab('employer')}
              className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all ${
                activeTab === 'employer'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              For Employers
            </button>
          </div>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <AnimatedSection key={step.step} delay={i * 150}>
              <div className="relative text-center group">
                {/* Connector line */}
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-indigo-200 to-transparent" />
                )}
                <div className="relative z-10">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-indigo-200 group-hover:scale-110 group-hover:shadow-xl transition-all duration-300">
                    <step.icon className="w-9 h-9 text-white" />
                  </div>
                  <span className="text-xs font-bold text-indigo-400 tracking-wider mb-2 block">STEP {step.step}</span>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">{step.title}</h3>
                  <p className="text-gray-500 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Testimonials ───────────────────── */
function TestimonialsSection() {
  const [current, setCurrent] = useState(0);
  const timerRef = useRef(null);

  const startTimer = useCallback(() => {
    timerRef.current = setInterval(() => {
      setCurrent((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 5000);
  }, []);

  useEffect(() => {
    startTimer();
    return () => clearInterval(timerRef.current);
  }, [startTimer]);

  const goTo = (idx) => {
    clearInterval(timerRef.current);
    setCurrent(idx);
    startTimer();
  };

  const prev = () => goTo((current - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
  const next = () => goTo((current + 1) % TESTIMONIALS.length);

  return (
    <section className="py-16 md:py-20 bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="text-center mb-12">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <Star className="w-4 h-4" /> TESTIMONIALS
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            What People Are Saying
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Join thousands of satisfied users who found their dream jobs and ideal candidates through JobPortal.
          </p>
        </AnimatedSection>

        <AnimatedSection delay={100} className="max-w-3xl mx-auto relative">
          <div className="bg-white rounded-3xl p-8 md:p-10 shadow-xl shadow-indigo-100/30 border border-gray-100">
            {/* Quote mark */}
            <div className="absolute -top-4 left-8 text-6xl text-indigo-100 font-serif leading-none select-none">&ldquo;</div>

            <div className="relative z-10">
              {/* Stars */}
              <div className="flex gap-1 mb-4">
                {Array.from({ length: TESTIMONIALS[current].rating }).map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                ))}
              </div>

              {/* Quote text */}
              <p className="text-lg md:text-xl text-gray-700 leading-relaxed mb-6 min-h-[80px]">
                {TESTIMONIALS[current].text}
              </p>

              {/* Author */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                  {TESTIMONIALS[current].avatar}
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{TESTIMONIALS[current].name}</p>
                  <p className="text-sm text-gray-500">{TESTIMONIALS[current].role}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-center gap-4 mt-6">
            <button onClick={prev} className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-indigo-50 hover:border-indigo-200 transition-colors shadow-sm">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div className="flex gap-2">
              {TESTIMONIALS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === current ? 'w-8 bg-indigo-600' : 'w-2 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              ))}
            </div>
            <button onClick={next} className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-indigo-50 hover:border-indigo-200 transition-colors shadow-sm">
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </AnimatedSection>
      </div>
    </section>
  );
}

/* ───────────────────── CTA Section ───────────────────── */
function CTASection() {
  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-2 gap-6">
          {/* Job Seeker CTA */}
          <AnimatedSection>
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-8 md:p-10 text-white">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full" />
              <div className="absolute -right-4 bottom-4 w-20 h-20 bg-white/5 rounded-full" />
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                  <Heart className="w-6 h-6" />
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold mb-3">Looking for a job?</h2>
                <p className="text-blue-100 mb-6 leading-relaxed">
                  Browse thousands of opportunities, get personalized recommendations, and apply with a single click. Your next career move starts here.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link to="/register" className="inline-flex items-center gap-2 px-6 py-3 bg-white text-indigo-700 rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg">
                    Get Started Free <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link to="/jobs" className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-colors border border-white/20">
                    <Search className="w-4 h-4" /> Browse Jobs
                  </Link>
                </div>
              </div>
            </div>
          </AnimatedSection>

          {/* Employer CTA */}
          <AnimatedSection delay={100}>
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-8 md:p-10 text-white">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full" />
              <div className="absolute -right-4 bottom-4 w-20 h-20 bg-white/5 rounded-full" />
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                  <Building2 className="w-6 h-6" />
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold mb-3">Hiring talent?</h2>
                <p className="text-emerald-100 mb-6 leading-relaxed">
                  Post jobs in minutes, access a curated talent pool, and streamline your hiring with powerful applicant tracking tools.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link to="/register" className="inline-flex items-center gap-2 px-6 py-3 bg-white text-emerald-700 rounded-xl font-semibold hover:bg-emerald-50 transition-colors shadow-lg">
                    Post a Job <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link to="/companies" className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-colors border border-white/20">
                    <Globe className="w-4 h-4" /> Explore Companies
                  </Link>
                </div>
              </div>
            </div>
          </AnimatedSection>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Why Choose Us ───────────────────── */
function WhyChooseUsSection() {
  const features = [
    { icon: Shield, title: 'Verified Employers', desc: 'Every company on our platform is vetted to ensure legitimate, high-quality job opportunities.' },
    { icon: Zap, title: 'Smart Matching', desc: 'Our AI-powered algorithm matches your skills and preferences with the most relevant opportunities.' },
    { icon: Target, title: 'Personalized Alerts', desc: 'Set up custom job alerts and never miss an opportunity that fits your career goals.' },
    { icon: Globe, title: 'Remote-First Options', desc: 'Find remote and hybrid positions from companies around the world, with location filters.' },
    { icon: BarChart3, title: 'Salary Insights', desc: 'Access real-time salary data and comparisons to negotiate better compensation packages.' },
    { icon: Award, title: 'Career Resources', desc: 'Free resume reviews, interview prep guides, and career advice from industry experts.' },
  ];

  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection className="text-center mb-12">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <CheckCircle2 className="w-4 h-4" /> WHY JOBPORTAL
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            Why Choose JobPortal?
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            We go beyond job listings. JobPortal is your complete career partner with tools and insights to accelerate your growth.
          </p>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <AnimatedSection key={feature.title} delay={i * 80}>
              <div className="bg-white rounded-2xl p-6 border border-gray-100 hover:shadow-lg hover:shadow-indigo-50 transition-all duration-300 group h-full">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 group-hover:bg-indigo-100 flex items-center justify-center mb-4 transition-colors">
                  <feature.icon className="w-6 h-6 text-indigo-600" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{feature.desc}</p>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Final CTA Banner ───────────────────── */
function FinalCTA() {
  return (
    <AnimatedSection>
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 rounded-3xl p-10 md:p-16 text-center text-white">
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute -top-20 -left-20 w-60 h-60 bg-white/10 rounded-full blur-xl" />
              <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-white/5 rounded-full blur-xl" />
            </div>
            <div className="relative z-10">
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold mb-4">
                Ready to Take the Next Step?
              </h2>
              <p className="text-lg text-white/80 max-w-2xl mx-auto mb-8">
                Join 50,000+ professionals who trust JobPortal to connect them with the right opportunities. It&apos;s free to get started.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Link to="/register" className="inline-flex items-center gap-2 px-8 py-4 bg-white text-indigo-700 rounded-xl font-bold hover:bg-indigo-50 transition-colors shadow-xl text-lg">
                  Create Free Account <ArrowRight className="w-5 h-5" />
                </Link>
                <Link to="/jobs" className="inline-flex items-center gap-2 px-8 py-4 bg-white/10 text-white rounded-xl font-semibold hover:bg-white/20 transition-colors border border-white/20 text-lg">
                  <Search className="w-5 h-5" /> Explore Jobs
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AnimatedSection>
  );
}

/* ═══════════════════ MAIN HOME PAGE ═══════════════════ */
export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <TrustedCompanies />
      <JobCategoriesSection />
      <FeaturedJobsSection />
      <TrendingSkillsSection />
      <HowItWorksSection />
      <WhyChooseUsSection />
      <TestimonialsSection />
      <CTASection />
      <FinalCTA />
    </div>
  );
}
