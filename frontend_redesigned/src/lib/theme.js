import { useSyncExternalStore } from 'react';
import { store } from './storage';

const KEY = 'tt_theme';
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let mode = store.get(KEY, 'system'); // 'system' | 'light' | 'dark'
const subs = new Set();

const resolved = () => (mode === 'system' ? (mq?.matches ? 'dark' : 'light') : mode);

function apply() {
  const dark = resolved() === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  // Keep the browser/status bar colour in sync with the app.
  let meta = document.querySelector('meta[data-live-theme]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.setAttribute('data-live-theme', '1');
    document.head.appendChild(meta);
  }
  meta.content = dark ? '#0A0D16' : '#F2F4F8';
  subs.forEach((f) => f());
}

export function setThemeMode(next) { mode = next; store.set(KEY, next); apply(); }
mq?.addEventListener?.('change', () => { if (mode === 'system') apply(); });
if (typeof document !== 'undefined') apply();

export function useTheme() {
  const m = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => mode);
  return { mode: m, resolved: resolved(), setMode: setThemeMode };
}
