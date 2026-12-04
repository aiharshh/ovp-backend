import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, unwrap } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      setUser(unwrap(await api.get('/users/current-user')));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refreshUser(); }, [refreshUser]);

  const login = async (identifier, password) => {
    const body = identifier.includes('@') ? { email: identifier, password } : { username: identifier, password };
    const d = unwrap(await api.post('/users/login', body));
    if (d?.accessToken) localStorage.setItem('accessToken', d.accessToken);
    await refreshUser();
  };

  const register = async (formData) => {
    await api.post('/users/register', formData);
  };

  const logout = async () => {
    try { await api.post('/users/logout'); } catch {}
    localStorage.removeItem('accessToken');
    setUser(null);
  };

  return <Ctx.Provider value={{ user, loading, login, register, logout, refreshUser }}>{children}</Ctx.Provider>;
}
