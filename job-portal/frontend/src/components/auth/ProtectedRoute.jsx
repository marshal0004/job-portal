import { Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useCurrentUser from '../hooks/useCurrentUser';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function ProtectedRoute({ children, role }) {
  const { isAuthenticated } = useAuthStore();
  const { user, loading } = useCurrentUser();

  if (loading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (role && user?.role !== role) return <Navigate to="/" replace />;

  return children;
}
