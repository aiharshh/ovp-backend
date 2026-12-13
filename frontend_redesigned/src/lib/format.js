const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const fmtNum = (n) => compact.format(Number(n) || 0);

export function fmtDur(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

export function timeAgo(date) {
  if (!date) return '';
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [name, secs] of units) {
    if (s >= secs) { const n = Math.floor(s / secs); return `${n} ${name}${n > 1 ? 's' : ''} ago`; }
  }
  return 'Just now';
}

export const fmtDate = (d, opts = { year: 'numeric', month: 'short', day: 'numeric' }) =>
  d ? new Date(d).toLocaleDateString('en', opts) : '';

// ---- helpers that hide the backend's different list shapes ----
// Paginated lists look like { docs, hasNextPage, page } (feeds use { feed, ... }), plain lists are arrays.
export const docsOf = (d) => (Array.isArray(d) ? d : d?.docs ?? d?.feed ?? d?.videos ?? []);
export const flatPages = (data) => (data?.pages ?? []).flatMap(docsOf);

// getLikedVideos returns each like as { likedVideo: {...} } (object after your backend fix, array in the past).
export function asVideo(x) {
  if (!x) return null;
  const lv = x.likedVideo ?? x.likedVideos;
  if (lv !== undefined) return Array.isArray(lv) ? lv[0] || null : lv;
  return x;
}

// getWatchHistory entries and feed items can be wrapped differently; normalise to a video-like object.
export const isVideoLike = (v) => v && v._id && v.title && (v.thumbnail || v.videoFile);

export function linkify(text) {
  // Splits text into [{t:'text'|'link'|'tag', v}] so React can render it safely (no innerHTML).
  const out = [];
  const re = /(https?:\/\/[^\s]+)|(#[\p{L}\p{N}_]+)/gu;
  let last = 0; let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) });
    out.push({ t: m[1] ? 'link' : 'tag', v: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

export async function shareLink(url, title) {
  const full = url.startsWith('http') ? url : `${location.origin}${url}`;
  try {
    if (navigator.share) { await navigator.share({ title, url: full }); return 'shared'; }
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch (e) {
    return e?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
