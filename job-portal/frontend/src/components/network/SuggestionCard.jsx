import { useState } from 'react';
import { UserPlus, Check, Users } from 'lucide-react';
import { Button } from '../ui/Button';
import { connectionsAPI } from '../../api/connections';
import { getInitials, truncate } from '../../utils/formatters';
import { toast } from 'sonner';

const avatarGradients = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-violet-500 to-purple-600',
  'from-cyan-500 to-blue-600',
];

function getGradient(name) {
  if (!name) return avatarGradients[0];
  const idx = name.charCodeAt(0) % avatarGradients.length;
  return avatarGradients[idx];
}

function SuggestionCard({ person, onConnect }) {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const name = person.name || person.full_name || `${person.first_name || ''} ${person.last_name || ''}`.trim() || 'Unknown';
  const headline = person.headline || person.title || person.role || '';
  const initials = getInitials(name);
  const gradient = getGradient(name);
  const mutualCount = person.mutual_connections ?? person.mutual_count ?? null;

  const handleConnect = async () => {
    setLoading(true);
    try {
      await connectionsAPI.sendRequest({ recipient_id: person.id });
      setSent(true);
      toast.success(`Request sent to ${name}`);
      onConnect?.(person.id);
    } catch {
      toast.error('Failed to send request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
      <div className="flex flex-col items-center text-center">
        {/* Avatar */}
        <div
          className={`w-14 h-14 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-semibold text-base mb-3`}
        >
          {initials}
        </div>

        {/* Name */}
        <h4 className="font-semibold text-gray-900 text-sm leading-tight">{name}</h4>

        {/* Headline */}
        {headline && (
          <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
            {truncate(headline, 60)}
          </p>
        )}

        {/* Mutual connections */}
        {mutualCount != null && mutualCount > 0 && (
          <div className="flex items-center gap-1 mt-1.5 text-xs text-gray-400">
            <Users className="h-3 w-3" />
            <span>{mutualCount} mutual</span>
          </div>
        )}

        {/* Connect button */}
        <div className="mt-3 w-full">
          {sent ? (
            <Button variant="secondary" size="sm" disabled className="w-full gap-1">
              <Check className="h-3.5 w-3.5" />
              Pending
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={handleConnect}
              loading={loading}
              className="w-full gap-1"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Connect
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export { SuggestionCard };
export default SuggestionCard;
