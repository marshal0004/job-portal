import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { twoFactorAPI } from '../../api/twoFactor';
import useAuthStore from '../../store/authStore';
import { toast } from 'sonner';
import { Briefcase, Shield, Key, ArrowLeft, Loader2 } from 'lucide-react';

export default function TwoFactorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, setAccessToken } = useAuthStore();

  const [mode, setMode] = useState('totp'); // 'totp' | 'backup'
  const [totpCode, setTotpCode] = useState(['', '', '', '', '', '']);
  const [backupCode, setBackupCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputRefs = useRef([]);
  const tempToken = location.state?.tempToken;
  const userId = location.state?.userId;

  // If no temp token, redirect to login
  useEffect(() => {
    if (!tempToken) {
      navigate('/login', { replace: true });
    }
  }, [tempToken, navigate]);

  // Auto-submit TOTP when all 6 digits are filled
  useEffect(() => {
    const code = totpCode.join('');
    if (code.length === 6 && totpCode.every((d) => d !== '')) {
      handleVerify(code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totpCode]);

  const handleVerify = async (code) => {
    if (loading) return;
    setLoading(true);
    setError('');

    try {
      const res = await twoFactorAPI.login({
        code,
        temp_token: tempToken,
      });

      const { access_token, user } = res.data;
      const role = user?.role || 'JOB_SEEKER';
      login(access_token, role);

      toast.success('Verification successful!');

      if (role === 'EMPLOYER') navigate('/employer/dashboard', { replace: true });
      else if (role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else navigate('/dashboard', { replace: true });
    } catch (err) {
      const message = err.response?.data?.detail || 'Invalid verification code';
      setError(message);
      toast.error(message);
      // Reset TOTP inputs on error
      setTotpCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleTotpInput = useCallback((index, value) => {
    // Only allow digits
    if (value && !/^\d$/.test(value)) return;

    const newCode = [...totpCode];
    newCode[index] = value;
    setTotpCode(newCode);

    // Move focus to next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }, [totpCode]);

  const handleTotpKeyDown = useCallback((index, e) => {
    if (e.key === 'Backspace') {
      if (!totpCode[index] && index > 0) {
        // If current input is empty, move to previous and clear it
        const newCode = [...totpCode];
        newCode[index - 1] = '';
        setTotpCode(newCode);
        inputRefs.current[index - 1]?.focus();
      } else {
        const newCode = [...totpCode];
        newCode[index] = '';
        setTotpCode(newCode);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }, [totpCode]);

  const handleTotpPaste = useCallback((e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 0) return;

    const newCode = [...totpCode];
    for (let i = 0; i < 6; i++) {
      newCode[i] = pasted[i] || '';
    }
    setTotpCode(newCode);

    // Focus on the next empty input or the last one
    const nextEmpty = newCode.findIndex((d) => d === '');
    if (nextEmpty !== -1) {
      inputRefs.current[nextEmpty]?.focus();
    } else {
      inputRefs.current[5]?.focus();
    }
  }, [totpCode]);

  const handleBackupSubmit = async (e) => {
    e.preventDefault();
    if (!backupCode.trim()) {
      setError('Please enter your backup code');
      return;
    }
    await handleVerify(backupCode.trim());
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <Briefcase className="w-12 h-12 text-indigo-600 mx-auto mb-4" />
          </Link>
          <div className="inline-flex items-center justify-center w-14 h-14 bg-indigo-50 dark:bg-indigo-950 rounded-2xl mb-4">
            <Shield className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Two-Factor Authentication
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">
            Enter the verification code from your authenticator app
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1 mb-6">
          <button
            onClick={() => { setMode('totp'); setError(''); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
              mode === 'totp'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Shield className="w-4 h-4" />
            Authenticator
          </button>
          <button
            onClick={() => { setMode('backup'); setError(''); setBackupCode(''); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
              mode === 'backup'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Key className="w-4 h-4" />
            Backup Code
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* TOTP Mode */}
        {mode === 'totp' && (
          <div className="bg-white dark:bg-gray-900 p-8 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm">
            <div className="flex justify-center gap-2 mb-6">
              {totpCode.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleTotpInput(index, e.target.value)}
                  onKeyDown={(e) => handleTotpKeyDown(index, e)}
                  onPaste={handleTotpPaste}
                  disabled={loading}
                  className={`w-12 h-14 text-center text-xl font-bold rounded-lg border-2 transition-colors outline-none ${
                    digit
                      ? 'border-indigo-500 dark:border-indigo-400 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                      : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                  } focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900`}
                  autoFocus={index === 0}
                />
              ))}
            </div>

            {loading && (
              <div className="flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying...
              </div>
            )}

            <p className="text-center text-xs text-gray-400 dark:text-gray-500 mt-4">
              Enter the 6-digit code from your authenticator app
            </p>
          </div>
        )}

        {/* Backup Code Mode */}
        {mode === 'backup' && (
          <form onSubmit={handleBackupSubmit} className="bg-white dark:bg-gray-900 p-8 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Backup Code
              </label>
              <input
                type="text"
                value={backupCode}
                onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                placeholder="XXXXX-XXXXX"
                disabled={loading}
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none font-mono text-center tracking-widest"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !backupCode.trim()}
              className="w-full py-2.5 bg-indigo-600 dark:bg-indigo-500 text-white rounded-lg font-medium hover:bg-indigo-700 dark:hover:bg-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                'Verify Backup Code'
              )}
            </button>
          </form>
        )}

        {/* Back to login */}
        <div className="text-center mt-6">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
