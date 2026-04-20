import { Wifi, Building2, ArrowLeftRight } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatWorkModel } from '../../utils/formatters';

const workModelConfig = {
  remote: { icon: Wifi, variant: 'success' },
  onsite: { icon: Building2, variant: 'default' },
  hybrid: { icon: ArrowLeftRight, variant: 'info' },
};

function RemoteBadge({ model, className }) {
  if (!model) return null;
  const config = workModelConfig[model] || workModelConfig.onsite;
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className={className}>
      <Icon className="h-3 w-3 mr-1" />
      {formatWorkModel(model)}
    </Badge>
  );
}

export { RemoteBadge };
