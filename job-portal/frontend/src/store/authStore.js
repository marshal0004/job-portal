import { create } from 'zustand';

const useAuthStore = create((set) => ({
  accessToken: localStorage.getItem('accessToken') || null,
  userRole: localStorage.getItem('userRole') || null,
  isAuthenticated: !!localStorage.getItem('accessToken'),

  setAccessToken: (token) => {
    localStorage.setItem('accessToken', token);
    set({ accessToken: token, isAuthenticated: !!token });
  },

  setUserRole: (role) => {
    localStorage.setItem('userRole', role);
    set({ userRole: role });
  },

  login: (token, role) => {
    localStorage.setItem('accessToken', token);
    localStorage.setItem('userRole', role);
    set({ accessToken: token, userRole: role, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userRole');
    set({ accessToken: null, userRole: null, isAuthenticated: false });
  },
}));

export default useAuthStore;
