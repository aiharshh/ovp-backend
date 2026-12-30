import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { progress } from './storage';

/*
  ONE shared <video> element for the whole app.
  - Watch page puts it in its player slot.
  - When you leave the Watch page it is moved (not recreated) into the mini player,
    so playback never stops. That is how the "keep watching while you browse" feature works.
  - Between moves it parks in a hidden holder so the browser never sees it leave the document.
*/
let el = null;
let holder = null;

function ensure() {
  if (el) return el;
  holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
  document.body.appendChild(holder);
  el = document.createElement('video');
  el.setAttribute('playsinline', '');
  el.setAttribute('webkit-playsinline', '');
  el.preload = 'metadata';
  el.controls = true;
  holder.appendChild(el);
  return el;
}

let movingUntil = 0;
function moveTo(container) {
  const v = ensure();
  if (!container || v.parentNode === container) return;
  const wasPlaying = !v.paused && !v.ended;
  movingUntil = Date.now() + 400;
  container.appendChild(v);
  // Some browsers pause media that is re-parented; resume if it was playing.
  if (wasPlaying) setTimeout(() => { if (v.paused) v.play().catch(() => {}); }, 60);
}
function park(container) {
  const v = ensure();
  if (v.parentNode === container) { movingUntil = Date.now() + 400; holder.appendChild(v); }
}

const Ctx = createContext(null);
export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ children }) {
  const [current, setCurrent] = useState(null);       // { id, src, poster, title, owner }
  const [watching, setWatching] = useState(false);    // is the Watch page on screen?
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState({ t: 0, d: 0 });
  const [muted, setMutedState] = useState(false);
  const currentRef = useRef(null);
  const shortsEl = useRef(null);                      // set by the Shorts page so shortcuts control the active short
  const lastSave = useRef(0);
  currentRef.current = current;

  useEffect(() => {
    const v = ensure();
    const onPlay = () => { setPlaying(true); setEnded(false); };
    const onPause = () => { if (Date.now() > movingUntil) setPlaying(false); };
    const onEnded = () => {
      setPlaying(false); setEnded(true);
      const c = currentRef.current; if (c) progress.remove(c.id);
    };
    const onTime = () => {
      setTime({ t: v.currentTime, d: v.duration || 0 });
      const c = currentRef.current;
      const now = Date.now();
      if (c && v.duration && now - lastSave.current > 4000 && !v.seeking) {
        lastSave.current = now;
        progress.set(c.id, v.currentTime, v.duration, { title: c.title, thumb: c.poster, owner: c.owner });
      }
    };
    const onMeta = () => {
      const c = currentRef.current; if (!c) return;
      const p = progress.get(c.id);
      if (p && p.t > 5 && v.duration && p.t < v.duration - 8) v.currentTime = p.t; // resume
      setTime({ t: v.currentTime, d: v.duration || 0 });
    };
    const onVol = () => setMutedState(v.muted);
    const evts = [['play', onPlay], ['pause', onPause], ['ended', onEnded], ['timeupdate', onTime], ['loadedmetadata', onMeta], ['volumechange', onVol]];
    evts.forEach(([e, f]) => v.addEventListener(e, f));
    return () => evts.forEach(([e, f]) => v.removeEventListener(e, f));
  }, []);

  const load = useCallback((meta) => {
    const v = ensure();
    if (currentRef.current?.id === meta.id && v.src) return; // already loaded, keep playing
    v.pause();
    v.poster = meta.poster || '';
    v.src = meta.src;
    setEnded(false);
    setCurrent(meta);
    currentRef.current = meta;
    v.play().catch(() => {}); // browsers may block autoplay with sound; the user can press play
  }, []);

  const close = useCallback(() => {
    const v = ensure();
    v.pause(); v.removeAttribute('src'); v.load();
    park(v.parentNode);
    setCurrent(null); setPlaying(false); setEnded(false);
  }, []);

  const toggle = useCallback(() => {
    const v = shortsEl.current || ensure();
    if (v.paused) v.play().catch(() => {}); else v.pause();
  }, []);
  const seekBy = useCallback((s) => {
    const v = shortsEl.current || ensure();
    if (!v.duration) return;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + s));
  }, []);
  const seekTo = useCallback((ratio) => {
    const v = shortsEl.current || ensure();
    if (v.duration) v.currentTime = v.duration * ratio;
  }, []);
  const toggleMute = useCallback(() => {
    const v = shortsEl.current || ensure();
    v.muted = !v.muted;
  }, []);
  const fullscreen = useCallback(() => {
    const v = shortsEl.current || ensure();
    if (document.fullscreenElement) document.exitFullscreen?.();
    else if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
    else v.webkitEnterFullscreen?.();
  }, []);
  const pip = useCallback(async () => {
    const v = ensure();
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch { /* not supported */ }
  }, []);

  // Lock-screen / headset controls and artwork (mobile "now playing")
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      if (!current) {
        navigator.mediaSession.metadata = null;
        ['play', 'pause', 'seekbackward', 'seekforward'].forEach((a) => navigator.mediaSession.setActionHandler(a, null));
        return;
      }
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: current.title || 'TwiTube',
        artist: current.owner?.fullName || current.owner?.username || '',
        artwork: current.poster ? [{ src: current.poster }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => ensure().play());
      navigator.mediaSession.setActionHandler('pause', () => ensure().pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(10));
    } catch { /* partially supported */ }
  }, [current, seekBy]);

  const value = useMemo(() => ({
    current, watching, setWatching, playing, ended, time, muted,
    load, close, toggle, seekBy, seekTo, toggleMute, fullscreen, pip,
    attach: (container) => moveTo(container),
    release: (container) => park(container),
    setControls: (on) => { ensure().controls = on; },
    media: () => shortsEl.current || ensure(),
    setShortsEl: (n) => { shortsEl.current = n; },
    hasMedia: () => !!(shortsEl.current || currentRef.current),
  }), [current, watching, playing, ended, time, muted, load, close, toggle, seekBy, seekTo, toggleMute, fullscreen, pip]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
