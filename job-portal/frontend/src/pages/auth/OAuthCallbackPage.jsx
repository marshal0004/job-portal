import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { Briefcase, Loader2 } from 'lucide-react';

function decodeToken(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export default function OAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setAccessToken, setRole, login } = useAuthStore();
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');
    const error = searchParams.get('error');

    if (error) {
      navigate('/login', { replace: true, state: { error: error.replace(/_/g, ' ') } });
      return;
    }

    if (!accessToken) {
      navigate('/login', { replace: true, state: { error: 'Authentication failed. No token received.' } });
      return;
    }

    // Store tokens
    const payload = decodeToken(accessToken);
    const role = payload?.role || 'JOB_SEEKER';

    login(accessToken, role);

    // Check if 2FA is required
    if (payload?.requires_2fa) {
      navigate('/2fa', {
        replace: true,
        state: { tempToken: accessToken, userId: payload.sub },
      });
      return;
    }

    // Redirect based on role
    if (role === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else if (role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  }, [searchParams, navigate, setAccessToken, setRole, login]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="text-center">
        <div className="mb-6">
          <Link to="/" className="inline-block">
            <Briefcase className="w-12 h-12 text-indigo-600 mx-auto" />
          </Link>
        </div>
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-4" />
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Authenticating...
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Please wait while we complete your sign-in.
        </p>
      </div>
    </div>
  );
}
