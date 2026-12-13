import { useEffect, useRef, useState } from 'react';

// Calls `onHit` when the element scrolls into view (infinite scroll).
export function useInView(onHit, enabled = true, margin = '600px') {
  const ref = useRef(null);
  const cb = useRef(onHit);
  cb.current = onHit;
  useEffect(() => {
    if (!enabled || !ref.current) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) cb.current(); }, { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [enabled, margin]);
  return ref;
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useMedia(query) {
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => setM(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return m;
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} - TwiTube` : 'TwiTube';
    return () => { document.title = 'TwiTube'; };
  }, [title]);
}
