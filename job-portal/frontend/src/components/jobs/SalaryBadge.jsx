import { formatSalary } from '../../utils/formatters';
import { Badge } from '../ui/Badge';

function SalaryBadge({ min, max, className }) {
  return (
    <Badge variant="primary" className={className}>
      {formatSalary(min, max)}
    </Badge>
  );
}

export { SalaryBadge };
