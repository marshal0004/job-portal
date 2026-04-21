import { Badge } from '../ui/Badge';
import { APPLICATION_STATUSES } from '../../utils/constants';

function StatusBadge({ status, className }) {
  const statusConfig = APPLICATION_STATUSES.find((s) => s.value === status);
  if (!statusConfig) {
    return <Badge className={className}>{status}</Badge>;
  }
  return (
    <Badge className={`${statusConfig.color} ${className || ''}`}>
      {statusConfig.label}
    </Badge>
  );
}

export { StatusBadge };
