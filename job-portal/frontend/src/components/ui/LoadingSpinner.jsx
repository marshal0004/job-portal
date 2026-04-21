function LoadingSpinner({ size = 'md', className = '' }) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <div className={`flex items-center justify-center py-12 ${className}`}>
      <div className={`${sizeClasses[size]} animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600`} />
    </div>
  );
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-10 h-10 animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600" />
    </div>
  );
}

export { LoadingSpinner, PageLoader };
export default LoadingSpinner;
