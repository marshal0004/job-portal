import { APPLICATION_STATUSES, APPLICATION_STATUS_LIST } from '../../utils/constants';
import { Check } from 'lucide-react';

function ApplicationTimeline({ currentStatus }) {
  const activeStatuses = ['applied', 'reviewing', 'shortlisted', 'interview', 'offered'];
  const currentIndex = activeStatuses.indexOf(currentStatus);
  const isRejected = currentStatus === 'rejected';
  const isWithdrawn = currentStatus === 'withdrawn';

  const steps = activeStatuses.map((status, index) => {
    const config = APPLICATION_STATUS_LIST ? APPLICATION_STATUS_LIST.find((s) => s.value === status) : APPLICATION_STATUSES[status.toUpperCase()];
    const isCompleted = !isRejected && !isWithdrawn && index <= currentIndex;
    const isCurrent = !isRejected && !isWithdrawn && index === currentIndex;

    return (
      <div key={status} className="flex items-center gap-3">
        <div
          className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            isCompleted
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-gray-300 bg-white text-gray-400'
          } ${isCurrent ? 'ring-2 ring-blue-200' : ''}`}
        >
          {isCompleted ? (
            <Check className="h-4 w-4" />
          ) : (
            <span className="text-xs font-medium">{index + 1}</span>
          )}
        </div>
        <div>
          <p
            className={`text-sm font-medium ${
              isCompleted ? 'text-gray-900' : 'text-gray-400'
            }`}
          >
            {config?.label || status}
          </p>
        </div>
      </div>
    );
  });

  return (
    <div className="space-y-1">
      {steps}
      {(isRejected || isWithdrawn) && (
        <div className="flex items-center gap-3 mt-2">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border-2 border-red-500 bg-red-500 text-white">
            <X className="h-4 w-4" />
          </div>
          <p className="text-sm font-medium text-red-600">
            {isRejected ? 'Rejected' : 'Withdrawn'}
          </p>
        </div>
      )}
    </div>
  );
}

function X(props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export { ApplicationTimeline };
