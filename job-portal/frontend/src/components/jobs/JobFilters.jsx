import { Select } from '../ui/Select';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import {
  EMPLOYMENT_TYPES,
  WORK_MODELS,
  EXPERIENCE_LEVELS,
  DATE_POSTED_OPTIONS,
  SORT_OPTIONS,
} from '../../utils/constants';
import { X, SlidersHorizontal } from 'lucide-react';

function JobFilters({ filters, onChange, onReset }) {
  const handleChange = (key, value) => {
    onChange({ ...filters, [key]: value || undefined });
  };

  const hasFilters = Object.values(filters).some((v) => v !== undefined && v !== '');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <SlidersHorizontal className="h-4 w-4" />
          Filters
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <X className="h-3 w-3 mr-1" />
            Clear all
          </Button>
        )}
      </div>

      <Select
        label="Employment Type"
        value={filters.employment_type || ''}
        onChange={(e) => handleChange('employment_type', e.target.value)}
      >
        <option value="">All Types</option>
        {EMPLOYMENT_TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </Select>

      <Select
        label="Work Model"
        value={filters.work_model || ''}
        onChange={(e) => handleChange('work_model', e.target.value)}
      >
        <option value="">All Models</option>
        {WORK_MODELS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </Select>

      <Select
        label="Experience Level"
        value={filters.experience_level || ''}
        onChange={(e) => handleChange('experience_level', e.target.value)}
      >
        <option value="">All Levels</option>
        {EXPERIENCE_LEVELS.map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      </Select>

      <Select
        label="Date Posted"
        value={filters.date_posted || ''}
        onChange={(e) => handleChange('date_posted', e.target.value)}
      >
        <option value="">Any Time</option>
        {DATE_POSTED_OPTIONS.map((d) => (
          <option key={d.value} value={d.value}>
            {d.label}
          </option>
        ))}
      </Select>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Salary Range
        </label>
        <div className="flex gap-2">
          <Input
            type="number"
            placeholder="Min"
            value={filters.salary_min || ''}
            onChange={(e) => handleChange('salary_min', e.target.value)}
          />
          <Input
            type="number"
            placeholder="Max"
            value={filters.salary_max || ''}
            onChange={(e) => handleChange('salary_max', e.target.value)}
          />
        </div>
      </div>

      <Select
        label="Location"
        value={filters.location || ''}
        onChange={(e) => handleChange('location', e.target.value)}
      >
        <option value="">All Locations</option>
        <option value="remote">Remote</option>
        <option value="new_york">New York</option>
        <option value="san_francisco">San Francisco</option>
        <option value="london">London</option>
        <option value="berlin">Berlin</option>
        <option value="tokyo">Tokyo</option>
      </Select>

      <Select
        label="Sort By"
        value={filters.sort || ''}
        onChange={(e) => handleChange('sort', e.target.value)}
      >
        {SORT_OPTIONS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

export { JobFilters };
