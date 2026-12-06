import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { useToast } from './toast';

export const useDebounced = (v, ms = 350) => {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
};

// Load-more list. fetcher(page) -> { items, next }
export function usePaged(fetcher, deps) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [next, setNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fRef = useRef(fetcher);
  fRef.current = fetcher;

  const load = useCallback(async (p, reset) => {
    setLoading(true); setError('');
    try {
      const r = await fRef.current(p);
      setItems((x) => (reset ? r.items : [...x, ...r.items]));
      setNext(!!r.next); setPage(p);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { setItems([]); load(1, true); }, deps); // eslint-disable-line
  return { items, loading, error, next, more: () => load(page + 1, false), reload: () => load(1, true), setItems };
}

export function useRequireAuth() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  return useCallback(() => {
    if (user) return true;
    toast('Log in to do that', 'err');
    nav('/login');
    return false;
  }, [user, nav, toast]);
}

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const n = !dark;
    document.documentElement.classList.toggle('dark', n);
    try { localStorage.setItem('theme', n ? 'dark' : 'light'); } catch {}
    setDark(n);
  };
  return [dark, toggle];
}
