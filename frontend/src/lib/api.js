import axios from 'axios';

// Bearer tokens only (no cookies): works with CORS_ORIGIN="*" and with cross-site hosting.
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api/v1', timeout: 45000 });

const store = {
  get access() { return localStorage.getItem('accessToken'); },
  get refresh() { return localStorage.getItem('refreshToken'); },
  set(a, r) { if (a) localStorage.setItem('accessToken', a); if (r) localStorage.setItem('refreshToken', r); },
  clear() { localStorage.removeItem('accessToken'); localStorage.removeItem('refreshToken'); },
};
export const tokens = store;

api.interceptors.request.use((c) => {
  if (store.access) c.headers.Authorization = `Bearer ${store.access}`;
  return c;
});

let refreshing = null;
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const o = err.config;
    const st = err.response?.status;
    if (st === 429) window.dispatchEvent(new CustomEvent('api:ratelimit'));
    const skip = /users\/(login|register|refresh-token)/.test(o?.url || '');
    if (st === 401 && !o._retry && !skip && store.refresh) {
      o._retry = true;
      try {
        // Backend accepts the refresh token in the body (cookies don't work cross-site).
        refreshing ||= api.post('/users/refresh-token', { refreshToken: store.refresh }).finally(() => (refreshing = null));
        const r = await refreshing;
        store.set(r.data?.data?.accessToken, r.data?.data?.refreshToken);
        return api(o);
      } catch {
        store.clear();
        window.dispatchEvent(new CustomEvent('auth:logout'));
      }
    }
    return Promise.reject(err);
  }
);

// Small GET cache + in-flight de-dupe. The API allows few requests per IP, so we avoid repeats.
const cache = new Map();
export function get(url, params, ttl = 30000) {
  const key = `${store.access ? 'a' : 'g'}|${url}|${JSON.stringify(params || {})}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.p;
  const p = api.get(url, { params }).then((r) => r.data?.data);
  cache.set(key, { t: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p;
}
export const bust = (prefix = '') => { for (const k of [...cache.keys()]) if (k.split('|')[1].startsWith(prefix)) cache.delete(k); };
export const send = async (method, url, data, config) => {
  const r = await api({ method, url, data, ...config });
  return r.data?.data;
};

export const errMsg = (e) => {
  if (e?.response?.status === 429) return 'Slow down a little, too many requests. Try again in a minute.';
  const d = e?.response?.data;
  if (typeof d === 'string') return d;
  if (d?.message) return d.message;
  if (e?.code === 'ECONNABORTED' || !e?.response) return "Can't reach the server. It may be waking up, try again in a few seconds.";
  return 'Something went wrong';
};

// ---- response shape helpers (backend returns different shapes per endpoint) ----
export const toList = (d) => (Array.isArray(d) ? d : d?.docs || d?.feed || d?.videos || d?.items || []);
export const hasNext = (d) => !!(d?.hasNextPage);
export const asVideo = (x) => {
  if (!x) return null;
  if (x.likedVideos) return x.likedVideos;                         // /likes/videos -> object form
  if (Array.isArray(x.likedVideo)) return x.likedVideo[0] || null; // array form (deleted video -> null)
  return x;
};
export const idOf = (x) => x?._id || x?.id;
export const ownerOf = (v) => (v?.owner && typeof v.owner === 'object' ? v.owner : {});

export const fmtNum = (n = 0) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n));
export const fmtViews = (n = 0) => `${fmtNum(n)} view${n === 1 ? '' : 's'}`;
export const fmtDur = (s = 0) => {
  s = Math.round(s || 0);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
export const timeAgo = (d) => {
  if (!d) return '';
  const s = (Date.now() - new Date(d)) / 1000;
  for (const [n, v] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]])
    if (s >= v) { const c = Math.floor(s / v); return `${c} ${n}${c > 1 ? 's' : ''} ago`; }
  return 'just now';
};
