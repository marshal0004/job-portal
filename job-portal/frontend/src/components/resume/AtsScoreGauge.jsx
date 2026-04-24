import { cn } from '../../lib/utils';

const getColor = (score) => {
  if (score >= 70) return { ring: 'stroke-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50', label: 'Good' };
  if (score >= 50) return { ring: 'stroke-yellow-500', text: 'text-yellow-600', bg: 'bg-yellow-50', label: 'Fair' };
  return { ring: 'stroke-red-500', text: 'text-red-600', bg: 'bg-red-50', label: 'Low' };
};

export default function AtsScoreGauge({ score = 0, size = 'md', loading = false }) {
  const { ring, text, bg, label } = getColor(score);

  const sizes = {
    sm: { svg: 'w-16 h-16', r: 28, center: 36, font: 'text-base', sw: 5, label: 'text-[9px]' },
    md: { svg: 'w-32 h-32', r: 52, center: 64, font: 'text-2xl', sw: 8, label: 'text-[10px]' },
    lg: { svg: 'w-40 h-40', r: 70, center: 80, font: 'text-3xl', sw: 10, label: 'text-xs' },
  };

  const s = sizes[size] || sizes.md;
  const circumference = 2 * Math.PI * s.r;
  const offset = circumference - (score / 100) * circumference;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2">
        <div className={cn('animate-pulse rounded-full bg-gray-100', s.svg)} />
        <span className="text-xs text-gray-400">Calculating...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <svg className={cn(s.svg, 'transform -rotate-90')} viewBox={`0 0 ${s.center * 2} ${s.center * 2}`}>
          {/* Background ring */}
          <circle
            cx={s.center}
            cy={s.center}
            r={s.r}
            fill="none"
            className="stroke-gray-100"
            strokeWidth={s.sw}
          />
          {/* Progress ring */}
          <circle
            cx={s.center}
            cy={s.center}
            r={s.r}
            fill="none"
            className={ring}
            strokeWidth={s.sw}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s ease-out' }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn(s.font, 'font-extrabold', text)}>{score}</span>
          <span className={cn(s.label, 'text-gray-400')}>/100</span>
        </div>
      </div>
      <div className="text-center">
        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', bg, text)}>
          {label}
        </span>
        {size !== 'sm' && (
          <p className={cn(s.label, 'text-gray-400 mt-1')}>ATS Compatibility</p>
        )}
      </div>
    </div>
  );
}
