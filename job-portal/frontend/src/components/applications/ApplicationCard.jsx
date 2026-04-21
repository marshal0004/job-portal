import { Link } from 'react-router-dom';
import { MapPin, Building2, Clock } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { StatusBadge } from './StatusBadge';
import { formatDate } from '../../utils/formatters';

function ApplicationCard({ application, onWithdraw }) {
  return (
    <Card>
      <CardContent>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="flex-1 min-w-0">
            <Link
              to={`/jobs/${application.job_id || application.job?.id}`}
              className="text-base font-semibold text-gray-900 hover:text-blue-600 transition-colors"
            >
              {application.job_title || application.job?.title}
            </Link>
            <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
              <Building2 className="h-4 w-4 flex-shrink-0" />
              <span>{application.company_name || application.job?.company_name || 'Company'}</span>
            </div>
            {(application.location || application.job?.location) && (
              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                <MapPin className="h-3 w-3" />
                {application.location || application.job?.location}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <StatusBadge status={application.status} />
          </div>
        </div>
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <Clock className="h-3 w-3" />
            Applied {formatDate(application.created_at || application.applied_at)}
          </span>
          {onWithdraw && (application.status === 'APPLIED' || application.status === 'applied') && (
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => onWithdraw(application.id)}
            >
              Withdraw
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export { ApplicationCard };
