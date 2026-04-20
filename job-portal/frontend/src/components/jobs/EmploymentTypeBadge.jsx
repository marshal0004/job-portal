import { Badge } from '../ui/Badge';
import { EMPLOYMENT_TYPES } from '../../utils/constants';
import { formatEmploymentType } from '../../utils/formatters';

function EmploymentTypeBadge({ type, className }) {
  if (!type) return null;
  return <Badge className={className}>{formatEmploymentType(type)}</Badge>;
}

export { EmploymentTypeBadge };
