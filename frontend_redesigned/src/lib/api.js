import axios from 'axios';

// "/api/v1" is proxied to your backend (Vite in dev, vercel.json / _redirects in production).
export const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

const KA = 'tt_access';
const KR = 'tt_refresh';
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const tokens = {
  get access() { return ls.get(KA); },
  get refresh() { return ls.get(KR); },
  set(a, r) { if (a) ls.set(KA, a); if (r) ls.set(KR, r); },
  clear() { ls.del(KA); ls.del(KR); },
};

export const api = axios.create({ baseURL: API_BASE, timeout: 45000 }); // Render free tier can take ~30s to wake up

api.interceptors.request.use((cfg) => {
  const t = tokens.access;
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

let refreshing = null; // one refresh at a time (the backend rotates refresh tokens)
const SKIP = /\/users\/(login|register|refresh-token)/;

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    const status = err.response?.status;
    if (status === 429) window.dispatchEvent(new CustomEvent('api:ratelimit'));
    if (status !== 401 || !original || original._retry || SKIP.test(original.url || '') || !tokens.refresh) {
      return Promise.reject(err);
    }
    original._retry = true;
    try {
      refreshing ??= axios
        .post(`${API_BASE}/users/refresh-token`, { refreshToken: tokens.refresh })
        .then((r) => {
          const d = r.data?.data;
          tokens.set(d?.accessToken, d?.refreshToken);
          return d?.accessToken;
        })
        .finally(() => { refreshing = null; });
      const fresh = await refreshing;
      if (!fresh) throw new Error('Refresh failed');
      original.headers.Authorization = `Bearer ${fresh}`;
      return api(original);
    } catch (e2) {
      // Only sign the person out if the server really rejected the refresh token (not on a network blip).
      if (e2.response) { tokens.clear(); window.dispatchEvent(new Event('auth:logout')); }
      return Promise.reject(e2);
    }
  }
);

// Every backend response is { statusCode, data, message, success } -> we only want .data
export const get = (url, params, config) => api.get(url, { params, ...config }).then((r) => r.data.data);
export const post = (url, body, config) => api.post(url, body, config).then((r) => r.data.data);
export const patch = (url, body, config) => api.patch(url, body, config).then((r) => r.data.data);
export const del = (url, config) => api.delete(url, config).then((r) => r.data.data);

export function errMsg(e, fallback = 'Something went wrong. Please try again.') {
  if (e?.code === 'ERR_CANCELED') return 'Cancelled.';
  if (e?.response) return e.response.data?.message || fallback;
  if (e?.code === 'ECONNABORTED') return 'The server took too long to answer. It may be waking up, try again in a moment.';
  if (e?.message === 'Network Error') return 'Cannot reach the server. Check your connection and try again.';
  return e?.message || fallback;
}
