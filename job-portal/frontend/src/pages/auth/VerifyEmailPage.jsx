import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle, XCircle, Briefcase } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { verifyEmail } from '../../api/auth';
import { toast } from 'sonner';

function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }
    verifyEmail(token)
      .then(() => {
        setStatus('success');
        toast.success('Email verified successfully!');
      })
      .catch(() => {
        setStatus('error');
        toast.error('Verification failed');
      });
  }, [token]);

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <Briefcase className="h-8 w-8 text-blue-600" />
          </Link>
        </div>

        <Card>
          <CardContent className="pt-6 text-center py-8">
            {status === 'loading' && (
              <div className="flex flex-col items-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
                <h2 className="text-xl font-semibold text-gray-900">Verifying your email...</h2>
              </div>
            )}
            {status === 'success' && (
              <div className="flex flex-col items-center">
                <div className="rounded-full bg-green-100 p-3 mb-4">
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
                <h2 className="text-xl font-semibold text-gray-900">Email Verified!</h2>
                <p className="text-gray-500 mt-2">
                  Your email has been verified. You can now sign in.
                </p>
                <Link to="/login" className="mt-4">
                  <Button>Sign In</Button>
                </Link>
              </div>
            )}
            {status === 'error' && (
              <div className="flex flex-col items-center">
                <div className="rounded-full bg-red-100 p-3 mb-4">
                  <XCircle className="h-8 w-8 text-red-600" />
                </div>
                <h2 className="text-xl font-semibold text-gray-900">Verification Failed</h2>
                <p className="text-gray-500 mt-2">
                  The verification link is invalid or has expired.
                </p>
                <Link to="/login" className="mt-4">
                  <Button variant="outline">Back to Login</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export { VerifyEmailPage };
