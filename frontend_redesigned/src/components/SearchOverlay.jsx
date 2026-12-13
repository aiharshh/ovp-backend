import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock, Search, X } from 'lucide-react';
import { get } from '../lib/api';
import { useDebounced } from '../lib/hooks';
import { docsOf, fmtNum } from '../lib/format';
import { recents } from '../lib/storage';
import { Spinner } from './ui';

export default function SearchOverlay({ open, onClose }) {
  const nav = useNavigate();
  const input = useRef(null);
  const [q, setQ] = useState('');
  const [rec, setRec] = useState([]);
  const dq = useDebounced(q.trim(), 250);
  const sug = useQuery({
    queryKey: ['suggest', dq], queryFn: () => get('/videos', { query: dq, limit: 5 }),
    enabled: open && dq.length >= 2, staleTime: 60_000,
  });

  useEffect(() => {
    if (!open) return undefined;
    setQ(''); setRec(recents.get());
    const t = setTimeout(() => input.current?.focus(), 30);
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { clearTimeout(t); document.removeEventListener('keydown', esc); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open) return null;
  const go = (term) => { const v = term.trim(); if (!v) return; recents.add(v); onClose(); nav(`/explore?q=${encodeURIComponent(v)}`); };
  const results = docsOf(sug.data);

  return (
    <div className="fixed inset-0 z-[85] flex flex-col bg-bg md:items-center md:bg-black/55 md:pt-16" role="dialog" aria-modal="true" aria-label="Search">
      <div className="hidden md:absolute md:inset-0 md:block" onClick={onClose} />
      <div className="relative flex min-h-0 flex-1 flex-col md:max-h-[70dvh] md:w-full md:max-w-2xl md:flex-none md:overflow-hidden md:rounded-3xl md:bg-surface md:shadow-2xl">
        <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex items-center gap-1 border-b border-line px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] md:pt-2">
          <button type="button" className="icon-btn md:hidden" onClick={onClose} aria-label="Close search"><ArrowLeft size={21} /></button>
          <Search size={19} className="ml-2 hidden shrink-0 text-mute md:block" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" autoComplete="off" placeholder="Search videos"
            className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-mute" aria-label="Search videos" />
          {sug.isFetching && <Spinner size={16} className="text-mute" />}
          {q && <button type="button" className="icon-btn" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear"><X size={18} /></button>}
          <button className="btn btn-primary btn-sm ml-1" disabled={!q.trim()}>Search</button>
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto p-2 pb-safe">
          {dq.length >= 2 ? (
            <>
              {results.map((v) => (
                <Link key={v._id} to={`/watch/${v._id}`} onClick={() => { recents.add(dq); onClose(); }} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
                  <img src={v.thumbnail} alt="" className="h-12 w-[86px] shrink-0 rounded-lg bg-raised object-cover" />
                  <span className="min-w-0 flex-1"><span className="line-clamp-1 font-semibold">{v.title}</span><span className="text-xs text-mute">{v.owner?.fullName} - {fmtNum(v.views)} views</span></span>
                </Link>
              ))}
              {!sug.isFetching && results.length === 0 && <p className="px-3 py-6 text-center text-sm text-mute">No videos match "{dq}".</p>}
              <button onClick={() => go(q)} className="mt-1 flex w-full items-center gap-3 rounded-xl p-3 text-left font-semibold text-beam hover:bg-raised"><Search size={18} />See all results for "{dq}"</button>
            </>
          ) : rec.length > 0 ? (
            <>
              <div className="flex items-center justify-between px-3 py-2"><span className="text-sm font-bold">Recent</span><button className="text-xs font-semibold text-mute hover:text-ink" onClick={() => { recents.clear(); setRec([]); }}>Clear all</button></div>
              {rec.map((r) => (
                <div key={r} className="flex items-center rounded-xl hover:bg-raised">
                  <button className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left" onClick={() => go(r)}><Clock size={17} className="shrink-0 text-mute" /><span className="truncate">{r}</span></button>
                  <button className="icon-btn h-9 w-9" aria-label={`Remove ${r}`} onClick={() => { recents.remove(r); setRec(recents.get()); }}><X size={16} /></button>
                </div>
              ))}
            </>
          ) : <p className="px-3 py-10 text-center text-sm text-mute">Type at least two letters to search videos.</p>}
        </div>
      </div>
    </div>
  );
}
