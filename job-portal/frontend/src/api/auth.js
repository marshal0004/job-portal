import client from './client';

export const register = (data) => client.post('/auth/register', data);
export const login = (data) => client.post('/auth/login', data);
export const refresh = () => client.post('/auth/refresh', {});
export const logout = () => client.post('/auth/logout');
export const logoutAll = () => client.post('/auth/logout-all');
export const verifyEmail = (token) => client.post('/auth/verify-email', { token });
export const forgotPassword = (email) => client.post('/auth/forgot-password', { email });
export const resetPassword = (token, new_password) => client.post('/auth/reset-password', { token, new_password });
export const resendVerification = (email) => client.post('/auth/resend-verification', { email });

export const authAPI = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  verifyEmail,
  forgotPassword,
  resetPassword,
  resendVerification,
};
