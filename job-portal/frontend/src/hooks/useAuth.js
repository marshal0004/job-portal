import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import * as authApi from '../api/auth';
import { toast } from 'sonner';

export function useAuth() {
  const navigate = useNavigate();
  const { setAccessToken, setRole, logout: storeLogout } = useAuthStore();

  const login = useCallback(
    async (credentials) => {
      try {
        const response = await authApi.login(credentials);
        const { access_token, user } = response.data;
        setAccessToken(access_token);
        if (user?.role) setRole(user.role);
        toast.success('Welcome back!');
        const role = user?.role || 'seeker';
        navigate(role === 'employer' ? '/employer/dashboard' : role === 'admin' ? '/admin/dashboard' : '/dashboard');
        return response.data;
      } catch (error) {
        const message = error.response?.data?.detail || 'Login failed';
        toast.error(message);
        throw error;
      }
    },
    [navigate, setAccessToken, setRole]
  );

  const register = useCallback(
    async (data) => {
      try {
        const response = await authApi.register(data);
        toast.success('Registration successful! Please check your email to verify your account.');
        navigate('/login');
        return response.data;
      } catch (error) {
        const message = error.response?.data?.detail || 'Registration failed';
        toast.error(message);
        throw error;
      }
    },
    [navigate]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    storeLogout();
    navigate('/');
    toast.success('Logged out successfully');
  }, [navigate, storeLogout]);

  return { login, register, logout };
}
