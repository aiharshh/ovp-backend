import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, bust, get, send, tokens } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [subs, setSubs] = useState([]);

  const loadSubs = useCallback(async (u) => {
    if (!u?._id) return setSubs([]);
    try {
      const d = await get(`/subscriptions/u/${u._id}`, null, 60000);
      setSubs((Array.isArray(d) ? d : []).map((x) => x.subscribedChannel).filter(Boolean));
    } catch { setSubs([]); }
  }, []);

  const reloadSubs = useCallback(async () => { bust('/subscriptions'); await loadSubs(user); }, [user, loadSubs]);

  useEffect(() => {
    (async () => {
      if (tokens.access || tokens.refresh) {
        try { const u = await send('get', '/users/current-user'); setUser(u); await loadSubs(u); } catch { tokens.clear(); }
      }
      setReady(true);
    })();
    const out = () => { setUser(null); setSubs([]); bust(''); };
    window.addEventListener('auth:logout', out);
    return () => window.removeEventListener('auth:logout', out);
  }, [loadSubs]);

  const login = async (identifier, password) => {
    const body = identifier.includes('@') ? { email: identifier.trim(), password } : { username: identifier.trim(), password };
    const d = await send('post', '/users/login', body);
    tokens.set(d.accessToken, d.refreshToken);
    bust('');
    setUser(d.user);
    await loadSubs(d.user);
  };
  const register = (fd) => send('post', '/users/register', fd);
  const logout = async () => {
    try { await api.post('/users/logout'); } catch {}
    tokens.clear(); bust(''); setUser(null); setSubs([]);
  };
  const refreshUser = async () => { const u = await send('get', '/users/current-user'); setUser(u); return u; };

  const value = useMemo(() => ({ user, ready, subs, login, register, logout, refreshUser, reloadSubs }), [user, ready, subs, reloadSubs]); // eslint-disable-line
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
