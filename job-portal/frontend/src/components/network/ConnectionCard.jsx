import { useState } from 'react';
import { UserPlus, UserMinus, Check, X } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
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

function ConnectionCard({ person, context = 'connection', onAction }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(person.status || null);

  const name = person.name || person.full_name || `${person.first_name || ''} ${person.last_name || ''}`.trim() || 'Unknown';
  const headline = person.headline || person.title || person.role || '';
  const initials = getInitials(name);
  const gradient = getGradient(name);

  const handleConnect = async () => {
    setLoading(true);
    try {
      await connectionsAPI.sendRequest({ recipient_id: person.id });
      setStatus('pending');
      toast.success('Connection request sent');
      onAction?.('sent', person.id);
    } catch {
      toast.error('Failed to send request');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    setLoading(true);
    try {
      await connectionsAPI.acceptRequest(person.id || person.connection_id);
      setStatus('connected');
      toast.success('Connection accepted');
      onAction?.('accepted', person.id || person.connection_id);
    } catch {
      toast.error('Failed to accept request');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    setLoading(true);
    try {
      await connectionsAPI.rejectRequest(person.id || person.connection_id);
      setStatus('rejected');
      toast.success('Request rejected');
      onAction?.('rejected', person.id || person.connection_id);
    } catch {
      toast.error('Failed to reject request');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm(`Remove ${name} from your connections?`)) return;
    setLoading(true);
    try {
      await connectionsAPI.removeConnection(person.id || person.connection_id);
      toast.success('Connection removed');
      onAction?.('removed', person.id || person.connection_id);
    } catch {
      toast.error('Failed to remove connection');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Avatar */}
          <div
            className={`flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-semibold text-sm`}
          >
            {initials}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-gray-900 text-sm truncate">{name}</h4>
            {headline && (
              <p className="text-xs text-gray-500 mt-0.5 truncate">{truncate(headline, 60)}</p>
            )}
            {person.mutual_connections != null && person.mutual_connections > 0 && (
              <p className="text-xs text-gray-400 mt-0.5">
                {person.mutual_connections} mutual connection{person.mutual_connections !== 1 ? 's' : ''}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex-shrink-0 flex items-center gap-1.5">
            {context === 'pending' && status !== 'accepted' && status !== 'rejected' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleAccept}
                  loading={loading}
                  className="gap-1"
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReject}
                  disabled={loading}
                  className="gap-1"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </>
            )}

            {context === 'suggestion' && (
              <>
                {status === 'pending' ? (
                  <Button variant="secondary" size="sm" disabled className="gap-1">
                    <Check className="h-3.5 w-3.5" />
                    Pending
                  </Button>
                ) : status === 'connected' ? (
                  <Button variant="secondary" size="sm" disabled className="gap-1">
                    <Check className="h-3.5 w-3.5" />
                    Connected
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleConnect}
                    loading={loading}
                    className="gap-1"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Connect
                  </Button>
                )}
              </>
            )}

            {context === 'connection' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={loading}
                className="gap-1 text-gray-500 hover:text-red-600 hover:bg-red-50"
              >
                <UserMinus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Remove</span>
              </Button>
            )}

            {context === 'pending' && status === 'accepted' && (
              <Button variant="secondary" size="sm" disabled className="gap-1">
                <Check className="h-3.5 w-3.5" />
                Accepted
              </Button>
            )}

            {context === 'pending' && status === 'rejected' && (
              <Button variant="secondary" size="sm" disabled className="gap-1">
                <X className="h-3.5 w-3.5" />
                Rejected
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export { ConnectionCard };
export default ConnectionCard;
