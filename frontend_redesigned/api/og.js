const API_BASE = (process.env.VITE_API_URL || 'https://twitube-backend-0o2g.onrender.com/api/v1').replace(/\/$/, '');
const SITE_URL = 'https://ovp-backend.vercel.app';

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default async function handler(req, res) {
  const { type, id, username } = req.query || {};
  let title = 'TwiTube — Video Streaming & Social Platform';
  let description = 'Watch videos, swipe Shorts, and follow creators in one place.';
  let image = `${SITE_URL}/icons/icon-512.png`;
  let url = SITE_URL;

  try {
    if (type === 'video' && id) {
      url = `${SITE_URL}/watch/${encodeURIComponent(id)}`;
      const r = await fetch(`${API_BASE}/videos/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(4500) });
      if (r.ok) {
        const json = await r.json();
        const v = json?.data;
        if (v?.title) {
          title = `${v.title} — TwiTube`;
          description = (v.description || `${v.owner?.fullName || 'Creator'} on TwiTube`).slice(0, 180);
          if (v.thumbnail) image = v.thumbnail;
        }
      }
    } else if (type === 'channel' && username) {
      url = `${SITE_URL}/c/${encodeURIComponent(username)}`;
      const r = await fetch(`${API_BASE}/users/c/${encodeURIComponent(username)}`, { signal: AbortSignal.timeout(4500) });
      if (r.ok) {
        const json = await r.json();
        const c = json?.data;
        if (c?.fullName || c?.username) {
          title = `${c.fullName || c.username} (@${c.username}) — TwiTube`;
          description = `Watch videos and posts from ${c.fullName || c.username} on TwiTube.`;
          if (c.avatar || c.coverImage) image = c.coverImage || c.avatar;
        }
      }
    }
  } catch {
    // Fall back to default TwiTube Open Graph tags on timeout or private video
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.status(200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta property="og:type" content="${type === 'video' ? 'video.other' : 'profile'}" />
  <meta property="og:url" content="${esc(url)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
</head>
<body><p>${esc(title)}</p></body>
</html>`);
}
