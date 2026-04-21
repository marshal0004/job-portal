import client from './client';

export const authAPI = {
  register: (data) => client.post('/auth/register', data),
  login: (data) => client.post('/auth/login', data),
  refresh: () => client.post('/auth/refresh', {}),
  logout: () => client.post('/auth/logout'),
  logoutAll: () => client.post('/auth/logout-all'),
  verifyEmail: (token) => client.post('/auth/verify-email', { token }),
  forgotPassword: (email) => client.post('/auth/forgot-password', { email }),
  resetPassword: (token, new_password) => client.post('/auth/reset-password', { token, new_password }),
  resendVerification: (email) => client.post('/auth/resend-verification', { email }),
};
