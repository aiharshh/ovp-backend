import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useQueryClient } from '@tanstack/react-query';
import { api, get, post, tokens } from './api';
import { identifyUser } from './analytics';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // On app start: if we have a saved token, ask the server who we are.
  useEffect(() => {
    let alive = true;
    (async () => {
      if (tokens.access || tokens.refresh) {
        try { const u = await get('/users/current-user'); if (alive) setUser(u); }
        catch (e) { if (e.response?.status === 401) tokens.clear(); }
      }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onLogout = () => { setUser(null); qc.clear(); };
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, [qc]);

  useEffect(() => {
    if (ready) identifyUser(user);
  }, [user, ready]);

  const login = useCallback(async (identifier, password) => {
    const id = identifier.trim();
    const body = { password, ...(id.includes('@') ? { email: id.toLowerCase() } : { username: id.toLowerCase() }) };
    const d = await post('/users/login', body);
    tokens.set(d.accessToken, d.refreshToken);
    qc.clear();            // results depend on who is signed in (liked, subscribed...)
    setUser(d.user);
    return d.user;
  }, [qc]);

  const googleLogin = useCallback(async (credential) => {
    const d = await post('/users/google', { credential });
    tokens.set(d.accessToken, d.refreshToken);
    qc.clear();
    setUser(d.user);
    return d.user;
  }, [qc]);

  const register = useCallback(async ({ fullName, username, email, password, avatar, coverImage }) => {
    const fd = new FormData();
    fd.append('fullName', fullName.trim());
    fd.append('username', username.trim().toLowerCase());
    fd.append('email', email.trim().toLowerCase());
    fd.append('password', password);
    if (avatar) fd.append('avatar', avatar);
    if (coverImage) fd.append('coverImage', coverImage);
    await api.post('/users/register', fd, { timeout: 120000 });
    return login(username, password);
  }, [login]);

  const logout = useCallback(async () => {
    try { await post('/users/logout'); } catch { /* sign out locally anyway */ }
    tokens.clear();
    setUser(null);
    qc.clear();
  }, [qc]);

  const refreshUser = useCallback(async () => {
    const u = await get('/users/current-user');
    setUser(u);
    return u;
  }, []);

    const value = useMemo(
      () => ({ user, setUser, ready, login, googleLogin, register, logout, refreshUser }),
      [user, ready, login, googleLogin, register, logout, refreshUser]
    );
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </GoogleOAuthProvider>
  );
}
