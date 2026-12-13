// Small, safe localStorage helpers (private mode / blocked storage must never crash the app).
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } },
  del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
};

// ----- watch progress (powers "Continue watching" and resume-where-you-left-off) -----
const PK = 'tt_progress';
export const progress = {
  all() { return store.get(PK, {}); },
  get(id) { return progress.all()[id] || null; },
  set(id, t, d, meta) {
    const all = progress.all();
    all[id] = { ...(all[id] || {}), ...(meta || {}), t, d, ts: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > 60) { // keep the 60 most recent
      keys.sort((a, b) => all[b].ts - all[a].ts).slice(60).forEach((k) => delete all[k]);
    }
    store.set(PK, all);
  },
  remove(id) { const all = progress.all(); delete all[id]; store.set(PK, all); },
  // Videos that are started but not finished, newest first.
  unfinished(limit = 10) {
    return Object.entries(progress.all())
      .map(([id, v]) => ({ id, ...v }))
      .filter((v) => v.title && v.t > 8 && v.d && v.t < v.d - 10)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, limit);
  },
  ratio(id) { const p = progress.get(id); return p?.d ? Math.min(1, p.t / p.d) : 0; },
};

// ----- recent searches -----
const SK = 'tt_recent_searches';
export const recents = {
  get() { return store.get(SK, []); },
  add(q) {
    const v = q.trim(); if (!v) return;
    store.set(SK, [v, ...recents.get().filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 8));
  },
  remove(q) { store.set(SK, recents.get().filter((x) => x !== q)); },
  clear() { store.del(SK); },
};

// ----- preferences -----
export const prefs = {
  get autoplayNext() { return store.get('tt_autoplay_next', true); },
  set autoplayNext(v) { store.set('tt_autoplay_next', !!v); },
  get shortsMuted() { return store.get('tt_shorts_muted', false); },
  set shortsMuted(v) { store.set('tt_shorts_muted', !!v); },
};

// The backend does not say whether *you* liked a post, so we remember it on this device.
export const likedPosts = {
  key: (uid) => `tt_liked_posts_${uid}`,
  has(uid, id) { return store.get(likedPosts.key(uid), []).includes(id); },
  set(uid, id, on) {
    const s = new Set(store.get(likedPosts.key(uid), []));
    on ? s.add(id) : s.delete(id);
    store.set(likedPosts.key(uid), [...s].slice(-500));
  },
};
