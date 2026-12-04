import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
});

api.interceptors.request.use((c) => {
  const t = localStorage.getItem('accessToken');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

let refreshing = null;
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const o = err.config;
    const skip = o?.url?.includes('/users/login') || o?.url?.includes('refresh-token');
    if (err.response?.status === 401 && !o._retry && !skip) {
      o._retry = true;
      try {
        refreshing ||= api.post('/users/refresh-token').finally(() => (refreshing = null));
        const r = await refreshing;
        const t = r.data?.data?.accessToken;
        if (t) localStorage.setItem('accessToken', t);
        return api(o);
      } catch {
        localStorage.removeItem('accessToken');
      }
    }
    return Promise.reject(err);
  }
);

// ---- response helpers (defensive: backend shapes vary) ----
export const unwrap = (r) => r.data?.data;
export const toList = (d) =>
  Array.isArray(d) ? d : d?.docs || d?.videos || d?.items || d?.results || d?.tweets || d?.comments || d?.feed || [];
export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
export const asVideo = (x) => x?.likedVideo || x?.video || x?.videoId || x;
export const ownerOf = (v) => v?.owner || v?.ownerDetails || v?.channel || v?.createdBy || {};
export const idOf = (x) => x?._id || x?.id;

export const fmtViews = (n = 0) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M views` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K views` : `${n} views`;
export const fmtDur = (s = 0) => {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
export const timeAgo = (d) => {
  if (!d) return '';
  const s = (Date.now() - new Date(d)) / 1000;
  const u = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [n, v] of u) if (s >= v) { const c = Math.floor(s / v); return `${c} ${n}${c > 1 ? 's' : ''} ago`; }
  return 'just now';
};
