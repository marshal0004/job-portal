import { useEffect, useState } from 'react';
import { meAPI } from '../api/me';
import useAuthStore from '../store/authStore';

export default function useCurrentUser() {
  const { isAuthenticated, accessToken } = useAuthStore();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    meAPI.getMe()
      .then((res) => {
        setUser(res.data.user);
        setProfile(res.data.profile);
      })
      .catch(() => {
        setUser(null);
        setProfile(null);
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated, accessToken]);

  return { user, profile, loading, setUser, setProfile };
}
