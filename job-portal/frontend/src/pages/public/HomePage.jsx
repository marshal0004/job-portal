import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jobsAPI } from '../../api/jobs';
import { newsletterAPI } from '../../api/newsletter';
import useParticleCanvas from '../../hooks/useParticleCanvas';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import {
  Search, Briefcase, Users, TrendingUp, ArrowRight, MapPin, DollarSign,
  Clock, Star, Zap, Globe, ChevronRight, Building2, GraduationCap,
  Heart, Rocket, Shield, Award, Sparkles, Target, BarChart3, Laptop,
  Code2, Palette, Database, Cloud, LineChart, Megaphone, PenTool,
  Headphones, Cpu, ChevronLeft, CheckCircle2, Play, Mail, Send,
  TrendingUp as TrendUp, Brain, BadgeCheck, Quote, CircleDollarSign,
  MessageSquare, ThumbsUp, Eye, Lightbulb, Menu
} from 'lucide-react';
import { formatSalary, formatLocation, formatRelativeDate, formatEmploymentType } from '../../utils/formatters';

/* ═══════════════════════════════════════════════════════════════════
   HOOKS — useCountUp & useTypingEffect (kept from original)
   ═══════════════════════════════════════════════════════════════════ */

function useCountUp(end, duration = 2000, startOnMount = true) {
  const [count, setCount] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    if (!startOnMount) return;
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

/* ═══════════════════════════════════════════════════════════════════
   STATIC DATA
   ═══════════════════════════════════════════════════════════════════ */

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
  { name: 'Technology', icon: Laptop, count: '2.5K+', color: 'from-blue-500 to-cyan-400', bg: 'bg-blue-50', accent: 'text-blue-600' },
  { name: 'Data Science', icon: LineChart, count: '1.2K+', color: 'from-purple-500 to-pink-400', bg: 'bg-purple-50', accent: 'text-purple-600' },
  { name: 'Design', icon: Palette, count: '800+', color: 'from-pink-500 to-rose-400', bg: 'bg-pink-50', accent: 'text-pink-600' },
  { name: 'Marketing', icon: Megaphone, count: '600+', color: 'from-orange-500 to-amber-400', bg: 'bg-orange-50', accent: 'text-orange-600' },
  { name: 'Finance', icon: BarChart3, count: '950+', color: 'from-green-500 to-emerald-400', bg: 'bg-green-50', accent: 'text-green-600' },
  { name: 'Support', icon: Headphones, count: '400+', color: 'from-teal-500 to-cyan-400', bg: 'bg-teal-50', accent: 'text-teal-600' },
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
  'Stripe', 'Spotify', 'Airbnb', 'Uber', 'Tesla', 'Adobe',
  'Salesforce', 'Oracle', 'IBM', 'Intel',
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

const SALARY_INSIGHTS = [
  { role: 'Software Engineer', min: 85, max: 165, median: 120, color: 'from-indigo-500 to-blue-500' },
  { role: 'Data Scientist', min: 90, max: 160, median: 125, color: 'from-purple-500 to-pink-500' },
  { role: 'Product Manager', min: 95, max: 175, median: 135, color: 'from-emerald-500 to-teal-500' },
  { role: 'UX Designer', min: 70, max: 140, median: 100, color: 'from-orange-500 to-amber-500' },
  { role: 'DevOps Engineer', min: 90, max: 170, median: 130, color: 'from-cyan-500 to-sky-500' },
];

const COMPANY_REVIEWS = [
  {
    company: 'Google',
    rating: 4.5,
    reviews: '12.4K',
    snippet: 'Great work-life balance and amazing perks. Culture of innovation and autonomy.',
    logo: 'G',
    logoColor: 'bg-blue-100 text-blue-700',
  },
  {
    company: 'Stripe',
    rating: 4.7,
    reviews: '3.2K',
    snippet: 'Exceptional engineering culture. Remote-first with strong emphasis on developer experience.',
    logo: 'S',
    logoColor: 'bg-violet-100 text-violet-700',
  },
  {
    company: 'Airbnb',
    rating: 4.3,
    reviews: '6.8K',
    snippet: 'Creative and inclusive workplace. Employees feel truly valued and empowered.',
    logo: 'A',
    logoColor: 'bg-rose-100 text-rose-700',
  },
];

/* ═══════════════════════════════════════════════════════════════════
   ENHANCED AnimatedSection — supports fade-up, fade-left, fade-right,
   zoom-in, flip-up
   ═══════════════════════════════════════════════════════════════════ */

const ANIMATION_STYLES = {
  'fade-up': {
    hidden: 'opacity-0 translate-y-10',
    visible: 'opacity-100 translate-y-0',
  },
  'fade-left': {
    hidden: 'opacity-0 -translate-x-10',
    visible: 'opacity-100 translate-x-0',
  },
  'fade-right': {
    hidden: 'opacity-0 translate-x-10',
    visible: 'opacity-100 translate-x-0',
  },
  'zoom-in': {
    hidden: 'opacity-0 scale-90',
    visible: 'opacity-100 scale-100',
  },
  'flip-up': {
    hidden: 'opacity-0 [transform:perspective(600px)_rotateX(15deg)_translateY(20px)]',
    visible: 'opacity-100 [transform:perspective(600px)_rotateX(0deg)_translateY(0px)]',
  },
};

function AnimatedSection({ children, className = '', delay = 0, animation = 'fade-up' }) {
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

  const style = ANIMATION_STYLES[animation] || ANIMATION_STYLES['fade-up'];

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ${visible ? style.visible : style.hidden} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Ripple Button — micro-interaction for primary buttons
   ═══════════════════════════════════════════════════════════════════ */

function RippleButton({ children, className = '', onClick, ...props }) {
  const btnRef = useRef(null);

  const handleClick = (e) => {
    const btn = btnRef.current;
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ripple = document.createElement('span');
    ripple.className = 'absolute rounded-full bg-white/30 animate-ping pointer-events-none';
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.style.width = ripple.style.height = '10px';
    ripple.style.transform = 'translate(-50%,-50%)';
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
    onClick?.(e);
  };

  return (
    <button
      ref={btnRef}
      className={`relative overflow-hidden ${className}`}
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   HERO SECTION — Particle canvas, gradient animation, glow search,
   floating badge, floating stats
   ═══════════════════════════════════════════════════════════════════ */

function HeroSection() {
  const navigate = useNavigate();
  const heroRef = useRef(null);
  const canvasRef = useParticleCanvas(heroRef, {
    particleCount: 55,
    maxRadius: 2.5,
    speed: 0.12,
    parallaxStrength: 25,
    baseColor: 'rgba(165,180,252,0.4)',
    lineColor: 'rgba(165,180,252,0.1)',
    lineDistance: 130,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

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
    <section ref={heroRef} className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-700 to-purple-800 text-white">
      {/* Shifting gradient animation */}
      <div
        className="absolute inset-0 animate-pulse"
        style={{
          background: 'linear-gradient(135deg, rgba(79,70,229,0.6) 0%, rgba(37,99,235,0.4) 25%, rgba(147,51,234,0.5) 50%, rgba(37,99,235,0.4) 75%, rgba(79,70,229,0.6) 100%)',
          backgroundSize: '400% 400%',
          animation: 'gradientShift 8s ease infinite',
        }}
      />
      <style>{`
        @keyframes gradientShift {
          0%   { background-position: 0% 50%; }
          50%  { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%      { transform: translateY(-8px); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50%      { transform: translateY(-12px) rotate(2deg); }
        }
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(99,102,241,0.3); }
          50%      { box-shadow: 0 0 40px rgba(99,102,241,0.5), 0 0 80px rgba(99,102,241,0.2); }
        }
        @keyframes badge-pulse {
          0%, 100% { transform: scale(1); }
          50%      { transform: scale(1.05); }
        }
        @keyframes marquee {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>

      {/* Particle canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
      />

      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden z-[1]">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-300/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-24 md:pt-24 md:pb-32">
        {/* Badge */}
        <AnimatedSection animation="zoom-in" className="text-center mb-6">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-sm font-medium">
            <Sparkles className="w-4 h-4 text-yellow-300" />
            #1 Job Platform — Trusted by 50K+ Professionals
          </span>
        </AnimatedSection>

        {/* Main heading */}
        <AnimatedSection delay={100} animation="fade-up" className="text-center mb-8">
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

        {/* Search bar with glow effect */}
        <AnimatedSection delay={200} animation="fade-up" className="max-w-4xl mx-auto mb-12">
          <form
            onSubmit={handleSearch}
            className={`bg-white/95 backdrop-blur-md rounded-2xl p-2 flex flex-col sm:flex-row gap-2 transition-all duration-500 ${
              searchFocused
                ? 'shadow-2xl shadow-indigo-400/40 ring-2 ring-indigo-400/50 scale-[1.01]'
                : 'shadow-2xl shadow-indigo-900/30'
            }`}
          >
            <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
              <Search className="w-5 h-5 text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="Job title, keyword, or company"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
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
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
              />
            </div>
            <RippleButton
              type="submit"
              className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-blue-700 transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 shrink-0"
            >
              <Search className="w-4 h-4" />
              Search Jobs
            </RippleButton>
          </form>

          {/* Quick search tags */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-sm">
            <span className="text-blue-200">Popular:</span>
            {['Remote Jobs', 'React Developer', 'Data Scientist', 'Product Manager', 'UI Designer'].map(tag => (
              <button
                key={tag}
                onClick={() => navigate(`/jobs?q=${tag}`)}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full border border-white/20 transition-all duration-200 hover:scale-105"
              >
                {tag}
              </button>
            ))}
          </div>
        </AnimatedSection>

        {/* Floating stats cards */}
        <AnimatedSection delay={300} animation="fade-up" className="grid grid-cols-3 gap-3 md:gap-6 max-w-2xl mx-auto">
          {[
            { value: jobsCount.toLocaleString() + '+', label: 'Active Jobs', icon: Briefcase },
            { value: companiesCount.toLocaleString() + '+', label: 'Companies', icon: Building2 },
            { value: seekersCount.toLocaleString() + '+', label: 'Job Seekers', icon: Users },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className="group bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 md:p-5 text-center transition-all duration-300 hover:bg-white/15 hover:border-white/25 hover:-translate-y-1"
              style={{ animation: `float ${3 + i * 0.5}s ease-in-out infinite`, animationDelay: `${i * 0.5}s` }}
            >
              <div className="flex items-center justify-center gap-2 mb-1">
                <stat.icon className="w-4 h-4 md:w-5 md:h-5 text-blue-200" />
                <span className="text-xl md:text-3xl font-extrabold">{stat.value}</span>
              </div>
              <span className="text-blue-200 text-xs md:text-sm">{stat.label}</span>
            </div>
          ))}
        </AnimatedSection>

        {/* Floating AI Match badge */}
        <div
          className="absolute top-28 right-4 md:right-12 lg:right-20 hidden md:flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 shadow-xl"
          style={{ animation: 'floatSlow 4s ease-in-out infinite' }}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-lg" style={{ animation: 'badge-pulse 2s ease-in-out infinite' }}>
            <Brain className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-xs text-blue-200">AI Match Score</p>
            <p className="text-sm font-bold">98% Relevance</p>
          </div>
        </div>

        {/* Floating Resume Score badge */}
        <div
          className="absolute bottom-32 left-4 md:left-12 lg:left-20 hidden lg:flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 shadow-xl"
          style={{ animation: 'floatSlow 5s ease-in-out infinite', animationDelay: '1s' }}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center shadow-lg" style={{ animation: 'badge-pulse 2.5s ease-in-out infinite' }}>
            <BadgeCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-xs text-blue-200">Resume Score</p>
            <p className="text-sm font-bold">Excellent</p>
          </div>
        </div>
      </div>

      {/* Wave divider */}
      <div className="absolute bottom-0 left-0 right-0 z-10">
        <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
          <path d="M0 40L48 36C96 32 192 24 288 28C384 32 480 48 576 52C672 56 768 48 864 40C960 32 1056 24 1152 28C1248 32 1344 48 1392 56L1440 64V80H1392C1344 80 1248 80 1152 80C1056 80 960 80 864 80C768 80 672 80 576 80C480 80 384 80 288 80C192 80 96 80 48 80H0V40Z" fill="#f9fafb" />
        </svg>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   INFINITE SCROLLING COMPANY MARQUEE
   ═══════════════════════════════════════════════════════════════════ */

function TrustedCompaniesMarquee() {
  const doubled = [...TRUSTED_COMPANIES, ...TRUSTED_COMPANIES];

  return (
    <section className="py-10 bg-gray-50 border-b border-gray-100 overflow-hidden">
      <p className="text-center text-sm text-gray-400 font-medium mb-6 uppercase tracking-wider">
        Trusted by leading companies worldwide
      </p>
      <div className="relative">
        {/* Fade edges */}
        <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-gray-50 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-gray-50 to-transparent z-10 pointer-events-none" />

        <div className="flex whitespace-nowrap" style={{ animation: 'marquee 30s linear infinite' }}>
          {doubled.map((company, i) => (
            <span
              key={`${company}-${i}`}
              className="inline-flex items-center gap-3 mx-8 text-xl md:text-2xl font-bold text-gray-300 hover:text-indigo-400 transition-colors duration-300 cursor-default select-none"
            >
              <Building2 className="w-5 h-5 opacity-40" />
              {company}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   JOB CATEGORIES — Glassmorphism cards
   ═══════════════════════════════════════════════════════════════════ */

function JobCategoriesSection() {
  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-12">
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
            <AnimatedSection key={cat.name} delay={i * 80} animation="zoom-in">
              <Link
                to={`/jobs?q=${cat.name}`}
                className="group block bg-white/60 backdrop-blur-md border border-white/40 rounded-2xl p-5 hover:bg-white/80 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/50 hover:-translate-y-1 transition-all duration-300 text-center"
              >
                <div className={`w-14 h-14 rounded-2xl ${cat.bg} flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform duration-300`}>
                  <cat.icon className={`w-7 h-7 ${cat.accent}`} />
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

/* ═══════════════════════════════════════════════════════════════════
   FEATURED JOBS SECTION
   ═══════════════════════════════════════════════════════════════════ */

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
        <AnimatedSection animation="fade-up" className="flex items-end justify-between mb-10">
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
              <AnimatedSection key={job.id} delay={i * 80} animation="fade-up">
                <Link to={`/jobs/${job.id}`} className="group block h-full">
                  <div className="h-full bg-white border border-gray-100 rounded-2xl p-6 hover:shadow-xl hover:shadow-indigo-100/30 hover:border-indigo-100 hover:-translate-y-1 transition-all duration-300">
                    {/* Top row: company + bookmark */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center text-indigo-700 font-bold text-sm group-hover:scale-105 transition-transform">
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

/* ═══════════════════════════════════════════════════════════════════
   SALARY INSIGHTS PREVIEW — CSS bar charts
   ═══════════════════════════════════════════════════════════════════ */

function SalaryInsightsSection() {
  const maxSalary = 200; // Scale: 0-200K

  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-12">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <CircleDollarSign className="w-4 h-4" /> SALARY INSIGHTS
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            Know Your Worth
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Explore salary ranges for popular roles. Make informed career decisions with real market data.
          </p>
        </AnimatedSection>

        <div className="max-w-3xl mx-auto">
          {SALARY_INSIGHTS.map((item, i) => (
            <AnimatedSection key={item.role} delay={i * 100} animation="fade-left">
              <div className="group mb-6 bg-gray-50/80 backdrop-blur-sm rounded-xl p-4 md:p-5 hover:bg-white hover:shadow-lg hover:shadow-indigo-50 transition-all duration-300 border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900 text-sm md:text-base">{item.role}</h3>
                  <div className="flex items-center gap-2 text-xs md:text-sm">
                    <span className="text-gray-400">${item.min}K</span>
                    <span className="text-gray-300">—</span>
                    <span className="font-bold text-gray-900">${item.max}K</span>
                  </div>
                </div>
                {/* Salary bar */}
                <div className="relative h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`absolute top-0 left-0 h-full bg-gradient-to-r ${item.color} rounded-full transition-all duration-700 group-hover:opacity-90`}
                    style={{
                      width: `${(item.max / maxSalary) * 100}%`,
                      marginLeft: `${(item.min / maxSalary) * 100}%`,
                    }}
                  />
                  {/* Median marker */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-1.5 h-5 bg-white rounded-full shadow-md border border-gray-200 z-10"
                    style={{ left: `${(item.median / maxSalary) * 100}%` }}
                    title={`Median: $${item.median}K`}
                  />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-gray-400">0K</span>
                  <span className="text-xs text-indigo-600 font-medium">Median: ${item.median}K</span>
                  <span className="text-xs text-gray-400">200K+</span>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>

        <AnimatedSection animation="fade-up" delay={600} className="text-center mt-8">
          <Link
            to="/salary-insights"
            className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-50 text-indigo-700 rounded-xl font-semibold hover:bg-indigo-100 transition-all duration-300 hover:-translate-y-0.5 group"
          >
            Explore Full Salary Data
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </AnimatedSection>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   TRENDING SKILLS
   ═══════════════════════════════════════════════════════════════════ */

function TrendingSkillsSection() {
  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-10">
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
            <AnimatedSection key={skill.name} delay={i * 60} animation="zoom-in">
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

/* ═══════════════════════════════════════════════════════════════════
   HOW IT WORKS — with flip-up animation
   ═══════════════════════════════════════════════════════════════════ */

function HowItWorksSection() {
  const [activeTab, setActiveTab] = useState('seeker');
  const steps = activeTab === 'seeker' ? HOW_IT_WORKS_SEEKER : HOW_IT_WORKS_EMPLOYER;

  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-10">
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
        <AnimatedSection delay={100} animation="zoom-in" className="flex justify-center mb-12">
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
            <AnimatedSection key={step.step} delay={i * 150} animation="flip-up">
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

/* ═══════════════════════════════════════════════════════════════════
   COMPANY REVIEWS PREVIEW — Glassmorphism + star ratings
   ═══════════════════════════════════════════════════════════════════ */

function CompanyReviewsSection() {
  return (
    <section className="py-16 md:py-20 bg-gradient-to-br from-indigo-50 via-purple-50/50 to-blue-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-12">
          <span className="inline-flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <MessageSquare className="w-4 h-4" /> COMPANY REVIEWS
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
            What Employees Say
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            Real reviews from real employees. Research companies before you apply.
          </p>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {COMPANY_REVIEWS.map((review, i) => (
            <AnimatedSection key={review.company} delay={i * 120} animation="fade-up">
              <div className="group bg-white/50 backdrop-blur-lg border border-white/60 rounded-2xl p-6 hover:bg-white/70 hover:shadow-xl hover:shadow-indigo-100/40 hover:-translate-y-1 transition-all duration-300 h-full">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-11 h-11 rounded-xl ${review.logoColor} flex items-center justify-center font-bold text-sm`}>
                    {review.logo}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{review.company}</h3>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.floor(review.rating) }).map((_, j) => (
                        <Star key={j} className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                      ))}
                      {review.rating % 1 !== 0 && (
                        <Star className="w-3.5 h-3.5 fill-yellow-400/50 text-yellow-400" />
                      )}
                      <span className="text-xs text-gray-500 ml-1">{review.rating}</span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">{review.snippet}</p>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Eye className="w-3.5 h-3.5" />
                  <span>{review.reviews} reviews</span>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>

        <AnimatedSection animation="fade-up" delay={400} className="text-center mt-8">
          <Link
            to="/companies"
            className="inline-flex items-center gap-2 px-6 py-3 bg-white/70 backdrop-blur-sm border border-indigo-100 text-indigo-700 rounded-xl font-semibold hover:bg-white hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 group"
          >
            View All Company Reviews
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </AnimatedSection>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   WHY CHOOSE US — Glassmorphism feature cards
   ═══════════════════════════════════════════════════════════════════ */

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
        <AnimatedSection animation="fade-up" className="text-center mb-12">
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
            <AnimatedSection key={feature.title} delay={i * 80} animation={i % 2 === 0 ? 'fade-left' : 'fade-right'}>
              <div className="bg-white/60 backdrop-blur-md border border-white/50 rounded-2xl p-6 hover:bg-white/80 hover:shadow-lg hover:shadow-indigo-50 hover:-translate-y-1 transition-all duration-300 group h-full">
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

/* ═══════════════════════════════════════════════════════════════════
   TESTIMONIALS — Glassmorphism
   ═══════════════════════════════════════════════════════════════════ */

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
    <section className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection animation="fade-up" className="text-center mb-12">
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

        <AnimatedSection delay={100} animation="zoom-in" className="max-w-3xl mx-auto relative">
          <div className="bg-white/60 backdrop-blur-xl border border-white/50 rounded-3xl p-8 md:p-10 shadow-xl shadow-indigo-100/20">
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

/* ═══════════════════════════════════════════════════════════════════
   CTA SECTION — Dual cards
   ═══════════════════════════════════════════════════════════════════ */

function CTASection() {
  return (
    <section className="py-16 md:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-2 gap-6">
          {/* Job Seeker CTA */}
          <AnimatedSection animation="fade-left">
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-8 md:p-10 text-white hover:shadow-2xl hover:shadow-indigo-200/40 transition-all duration-300 hover:-translate-y-1">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full" />
              <div className="absolute -right-4 bottom-4 w-20 h-20 bg-white/5 rounded-full" />
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center mb-4">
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
                  <Link to="/jobs" className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-sm text-white rounded-xl font-medium hover:bg-white/20 transition-colors border border-white/20">
                    <Search className="w-4 h-4" /> Browse Jobs
                  </Link>
                </div>
              </div>
            </div>
          </AnimatedSection>

          {/* Employer CTA */}
          <AnimatedSection animation="fade-right" delay={100}>
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-8 md:p-10 text-white hover:shadow-2xl hover:shadow-emerald-200/40 transition-all duration-300 hover:-translate-y-1">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full" />
              <div className="absolute -right-4 bottom-4 w-20 h-20 bg-white/5 rounded-full" />
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center mb-4">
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
                  <Link to="/companies" className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-sm text-white rounded-xl font-medium hover:bg-white/20 transition-colors border border-white/20">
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

/* ═══════════════════════════════════════════════════════════════════
   NEWSLETTER SIGNUP SECTION
   ═══════════════════════════════════════════════════════════════════ */

function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setStatus('loading');
    try {
      await newsletterAPI.subscribe(email);
      setStatus('success');
      setEmail('');
    } catch {
      setStatus('error');
    }
    setTimeout(() => setStatus('idle'), 4000);
  };

  return (
    <section className="py-16 md:py-20 bg-gradient-to-br from-indigo-600 via-blue-700 to-purple-800 text-white relative overflow-hidden">
      {/* Decorative */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-20 -left-20 w-80 h-80 bg-white/5 rounded-full blur-2xl" />
        <div className="absolute -bottom-20 -right-20 w-96 h-96 bg-purple-400/10 rounded-full blur-2xl" />
      </div>

      <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <AnimatedSection animation="fade-up">
          <div className="w-14 h-14 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Mail className="w-7 h-7 text-blue-200" />
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold mb-3">
            Stay Ahead of the Curve
          </h2>
          <p className="text-blue-100 mb-8 max-w-lg mx-auto">
            Get weekly job alerts, career tips, and industry insights delivered straight to your inbox. No spam, unsubscribe anytime.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
            <div className="flex-1 relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                required
                className="w-full pl-12 pr-4 py-3.5 bg-white/95 text-gray-900 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300 transition-all placeholder-gray-400"
              />
            </div>
            <RippleButton
              type="submit"
              disabled={status === 'loading'}
              className="px-6 py-3.5 bg-white text-indigo-700 rounded-xl font-semibold hover:bg-indigo-50 transition-all shadow-lg disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {status === 'loading' ? (
                <span className="w-5 h-5 border-2 border-indigo-700/30 border-t-indigo-700 rounded-full animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Subscribe
                </>
              )}
            </RippleButton>
          </form>

          {status === 'success' && (
            <p className="mt-4 text-green-300 font-medium flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> You&apos;re subscribed! Check your inbox for confirmation.
            </p>
          )}
          {status === 'error' && (
            <p className="mt-4 text-red-300 font-medium flex items-center justify-center gap-2">
              Something went wrong. Please try again.
            </p>
          )}

          <p className="mt-4 text-blue-200/60 text-xs">
            By subscribing, you agree to our Privacy Policy. We respect your inbox.
          </p>
        </AnimatedSection>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   FINAL CTA BANNER
   ═══════════════════════════════════════════════════════════════════ */

function FinalCTA() {
  return (
    <AnimatedSection animation="zoom-in">
      <section className="py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 rounded-3xl p-10 md:p-16 text-center text-white hover:shadow-2xl hover:shadow-indigo-200/30 transition-shadow duration-500">
            {/* Shimmer overlay */}
            <div className="absolute inset-0 opacity-20" style={{
              backgroundImage: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.15) 50%, transparent 100%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 3s ease-in-out infinite',
            }} />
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
                <Link to="/register" className="inline-flex items-center gap-2 px-8 py-4 bg-white text-indigo-700 rounded-xl font-bold hover:bg-indigo-50 transition-colors shadow-xl text-lg hover:-translate-y-0.5 transition-all">
                  Create Free Account <ArrowRight className="w-5 h-5" />
                </Link>
                <Link to="/jobs" className="inline-flex items-center gap-2 px-8 py-4 bg-white/10 backdrop-blur-sm text-white rounded-xl font-semibold hover:bg-white/20 transition-colors border border-white/20 text-lg">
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

/* ═══════════════════════════════════════════════════════════════════
   HOME PAGE — Main export
   ═══════════════════════════════════════════════════════════════════ */

export default function HomePage() {
  return (
    <div className="overflow-x-hidden">
      <HeroSection />
      <TrustedCompaniesMarquee />
      <JobCategoriesSection />
      <FeaturedJobsSection />
      <SalaryInsightsSection />
      <TrendingSkillsSection />
      <HowItWorksSection />
      <CompanyReviewsSection />
      <WhyChooseUsSection />
      <TestimonialsSection />
      <CTASection />
      <NewsletterSection />
      <FinalCTA />
    </div>
  );
}
