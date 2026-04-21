import { cn } from '../../lib/utils';
import { CheckCircle, Circle, AlertCircle } from 'lucide-react';

function ProfileCompleteness({ profile }) {
  if (!profile) return null;

  const fields = [
    { key: 'full_name', label: 'Full Name' },
    { key: 'headline', label: 'Headline' },
    { key: 'location', label: 'Location' },
    { key: 'phone', label: 'Phone' },
    { key: 'bio', label: 'Bio' },
    { key: 'skills', label: 'Skills' },
    { key: 'resume', label: 'Resume' },
  ];

  const completed = fields.filter(
    (f) => profile[f.key] && (Array.isArray(profile[f.key]) ? profile[f.key].length > 0 : true)
  );
  const percentage = Math.round((completed.length / fields.length) * 100);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900">Profile Completeness</h3>
        <span
          className={cn(
            'text-sm font-bold',
            percentage >= 80
              ? 'text-green-600'
              : percentage >= 50
              ? 'text-yellow-600'
              : 'text-red-600'
          )}
        >
          {percentage}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 mb-4">
        <div
          className={cn(
            'h-2 rounded-full transition-all duration-500',
            percentage >= 80
              ? 'bg-green-500'
              : percentage >= 50
              ? 'bg-yellow-500'
              : 'bg-red-500'
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <ul className="space-y-2">
        {fields.map((f) => {
          const isComplete = profile[f.key] && (Array.isArray(profile[f.key]) ? profile[f.key].length > 0 : true);
          const Icon = isComplete ? CheckCircle : Circle;
          return (
            <li key={f.key} className="flex items-center gap-2 text-sm">
              <Icon
                className={cn(
                  'h-4 w-4 flex-shrink-0',
                  isComplete ? 'text-green-500' : 'text-gray-300'
                )}
              />
              <span className={isComplete ? 'text-gray-700' : 'text-gray-400'}>
                {f.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export { ProfileCompleteness };
