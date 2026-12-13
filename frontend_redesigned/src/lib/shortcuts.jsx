import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePlayer } from './player';
import { useUI } from './uictx';

const GO = { h: '/', e: '/explore', s: '/shorts', f: '/following', l: '/library', u: '/upload' };

/* Renders nothing. Listens for keys anywhere in the app (ignored while you type in a field). */
export default function GlobalShortcuts() {
  const nav = useNavigate();
  const loc = useLocation();
  const player = usePlayer();
  const ui = useUI();
  const seq = useRef(0);
  const ref = useRef({});
  ref.current = { nav, loc, player, ui };

  useEffect(() => {
    const onKey = (e) => {
      const { nav: go, loc: l, player: p, ui: u } = ref.current;
      const t = e.target;
      const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      const k = e.key;

      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k') { e.preventDefault(); u.openSearch(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (k === '/') { e.preventDefault(); u.openSearch(); return; }
      if (k === '?') { u.openHelp(); return; }

      // "g" then a letter, like GitHub
      if (Date.now() - seq.current < 1200 && GO[k.toLowerCase()]) { seq.current = 0; go(GO[k.toLowerCase()]); return; }
      if (k.toLowerCase() === 'g') { seq.current = Date.now(); return; }

      const onShorts = l.pathname.startsWith('/shorts');
      const onWatch = l.pathname.startsWith('/watch');
      const isVideoFocus = t.tagName === 'VIDEO';
      const interactive = /^(BUTTON|A)$/.test(t.tagName);

      if (k.toLowerCase() === 'i') {                       // minimise / expand
        if (onWatch) { e.preventDefault(); if (window.history.length > 1) go(-1); else go('/'); }
        else if (p.current && !p.watching) { e.preventDefault(); go(`/watch/${p.current.id}`); }
        return;
      }
      if (!p.hasMedia()) return;

      const lower = k.toLowerCase();
      if (k === ' ' && !interactive && !isVideoFocus) { e.preventDefault(); p.toggle(); }
      else if (lower === 'k' && !onShorts) p.toggle();
      else if (lower === 'm') p.toggleMute();
      else if (lower === 'f') p.fullscreen();
      else if (lower === 'j' && !onShorts) p.seekBy(-10);
      else if (lower === 'l' && !onShorts) p.seekBy(10);
      else if (k === 'ArrowLeft' && !isVideoFocus && !interactive) p.seekBy(-5);
      else if (k === 'ArrowRight' && !isVideoFocus && !interactive) p.seekBy(5);
      else if (/^[0-9]$/.test(k)) p.seekTo(Number(k) / 10);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return null;
}
