import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, House, Compass, Users, Upload, LayoutDashboard, Library, Moon, CornerDownLeft } from 'lucide-react';
import { get, toList, fmtViews } from '../lib/api';
import { useDebounced, useTheme } from '../lib/hooks';

// Ctrl/Cmd+K quick switcher (like Discord): jump anywhere, or search videos.
export default function Palette({ open, onClose }) {
  const nav = useNavigate();
  const [, toggleTheme] = useTheme();
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [i, setI] = useState(0);
  const dq = useDebounced(q.trim(), 400);
  const input = useRef(null);

  useEffect(() => { if (open) { setQ(''); setRes([]); setI(0); setTimeout(() => input.current?.focus(), 30); } }, [open]);
  useEffect(() => {
    if (!open || dq.length < 2) return setRes([]);
    get('/videos', { page: 1, limit: 5, query: dq }, 60000).then((d) => setRes(toList(d))).catch(() => setRes([]));
  }, [dq, open]);

  const go = (to) => () => { onClose(); nav(to); };
  const actions = useMemo(() => [
    { label: 'Home', icon: House, run: go('/') }, { label: 'Explore', icon: Compass, run: go('/explore') },
    { label: 'Following', icon: Users, run: go('/following') }, { label: 'Upload a video', icon: Upload, run: go('/upload') },
    { label: 'Studio', icon: LayoutDashboard, run: go('/studio') }, { label: 'Library', icon: Library, run: go('/library/history') },
    { label: 'Toggle dark mode', icon: Moon, run: () => { toggleTheme(); onClose(); } },
  ], []); // eslint-disable-line
  const list = [
    ...(q.trim() ? [{ label: `Search “${q.trim()}”`, icon: Search, run: go(`/explore?q=${encodeURIComponent(q.trim())}`) }] : []),
    ...res.map((v) => ({ label: v.title, sub: fmtViews(v.views), thumb: v.thumbnail, run: go(`/watch/${v._id}`) })),
    ...actions.filter((a) => !q.trim() || a.label.toLowerCase().includes(q.toLowerCase())),
  ];

  if (!open) return null;
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === 'Enter') list[i]?.run();
    else if (e.key === 'Escape') onClose();
  };
  return (
    <div className="fixed inset-0 z-[95] grid place-items-start justify-items-center p-4 pt-[14vh]" role="dialog" aria-modal="true" aria-label="Quick switcher">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={onClose} />
      <div className="card relative w-full max-w-xl animate-rise overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-mute" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={key} placeholder="Where would you like to go?" className="w-full bg-transparent py-4 text-[15px] outline-none placeholder:text-mute" />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-bold text-mute">ESC</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {list.map((r, n) => (
            <li key={n}>
              <button onClick={r.run} onMouseMove={() => setI(n)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${n === i ? 'bg-raised' : ''}`}>
                {r.thumb ? <img src={r.thumb} alt="" className="h-9 w-14 rounded-lg object-cover" /> : <r.icon size={18} className="text-orchid" />}
                <span className="min-w-0 flex-1 truncate">{r.label}{r.sub && <span className="ml-2 font-normal text-mute">{r.sub}</span>}</span>
                {n === i && <CornerDownLeft size={14} className="text-mute" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
