import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Clapperboard, MessageCircle, Play, Share2, Volume2, VolumeX } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Like from '../components/Like';
import SubscribeButton from '../components/SubscribeButton';
import { Avatar, Empty, ErrorState, Spinner } from '../components/ui';
import { usePlayer } from '../lib/player';
import { useUid, useVideo, useVideoList } from '../lib/queries';
import { flatPages, fmtNum, shareLink } from '../lib/format';
import { prefs } from '../lib/storage';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';

function ShortItem({ v, index, active, near, muted, setMuted, register }) {
  const toast = useToast();
  const qc = useQueryClient();
  const uid = useUid();
  const vid = useRef(null);
  const bar = useRef(null);
  const [portrait, setPortrait] = useState(false);
  const [flash, setFlash] = useState(null);
  const [seen, setSeen] = useState(false);   // opening the video details after 1.5s also counts the view on the server
  const info = useVideo(seen ? v._id : null);
  const d = info.data;

  useEffect(() => {
    const el = vid.current;
    if (!el) return undefined;
    if (active) {
      el.muted = muted;
      el.play().catch(() => { el.muted = true; setMuted(true); el.play().catch(() => {}); }); // sound blocked until the first tap
      register(el);
      const t = setTimeout(() => setSeen(true), 1500);
      return () => clearTimeout(t);
    }
    el.pause(); el.currentTime = 0; setSeen(false);
    return undefined;
  }, [active, near]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (vid.current) vid.current.muted = muted; }, [muted]);

  const tap = () => {
    const el = vid.current; if (!el) return;
    if (el.paused) { el.play().catch(() => {}); setFlash('play'); } else { el.pause(); setFlash('pause'); }
    setTimeout(() => setFlash(null), 500);
  };

  const patch = (fn) => qc.setQueryData(['video', v._id, uid], (o) => (o ? fn(o) : o));

  return (
    <div className="relative h-full w-full overflow-hidden bg-black md:h-[calc(100%-1.5rem)] md:w-auto md:aspect-[9/16] md:rounded-3xl" data-active={active}>
      {near ? (
        <video ref={vid} src={v.videoFile} poster={v.thumbnail} loop playsInline preload={active ? 'auto' : 'metadata'} muted={muted}
          className={`h-full w-full ${portrait ? 'object-cover' : 'object-contain'}`}
          onLoadedMetadata={(e) => setPortrait(e.currentTarget.videoHeight > e.currentTarget.videoWidth)}
          onTimeUpdate={(e) => { if (bar.current && e.currentTarget.duration) bar.current.style.width = `${(e.currentTarget.currentTime / e.currentTarget.duration) * 100}%`; }} />
      ) : <img src={v.thumbnail} alt="" className="h-full w-full object-contain" />}

      <button className="absolute inset-0 touch-pan-y" onClick={tap} aria-label="Play or pause" />
      {flash && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="grid h-20 w-20 animate-pop place-items-center rounded-full bg-black/50 text-white"><Play size={34} className={flash === 'play' ? 'ml-1 fill-current' : 'hidden'} />{flash === 'pause' && <span className="flex gap-1.5"><i className="h-8 w-2.5 rounded bg-white" /><i className="h-8 w-2.5 rounded bg-white" /></span>}</span></span>}

      <button onClick={() => { setMuted((m) => { prefs.shortsMuted = !m; return !m; }); }} className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white md:top-3" aria-label={muted ? 'Unmute' : 'Mute'}>
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pb-5 pt-24 text-white">
        <div className="pointer-events-auto flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <Link to={`/c/${v.owner?.username}`}><Avatar src={v.owner?.avatar} name={v.owner?.fullName} size={36} /></Link>
              <Link to={`/c/${v.owner?.username}`} className="min-w-0 truncate text-sm font-bold">@{v.owner?.username}</Link>
              {d?.owner && <SubscribeButton channelId={d.owner._id} subscribed={d.owner.isSubscribed} small />}
            </div>
            <p className="mt-2 line-clamp-2 text-[15px] font-semibold leading-snug">{v.title}</p>
            <p className="mt-0.5 text-xs text-white/70">{fmtNum(v.views)} views</p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-2">
            <span data-like>
              <Like kind="v" id={v._id} variant="ghost" onDark liked={d?.isLiked} count={d?.likesCount || 0} label="like videos"
                className="!h-auto !flex-col !gap-0.5 !rounded-2xl !bg-black/35 !px-3 !py-2 [&_svg]:h-6 [&_svg]:w-6"
                onToggle={(on) => patch((o) => ({ ...o, isLiked: on, likesCount: Math.max(0, (o.likesCount || 0) + (on ? 1 : -1)) }))} />
            </span>
            <Link to={`/watch/${v._id}`} className="grid h-12 w-12 place-items-center rounded-2xl bg-black/35" aria-label="Open comments"><MessageCircle size={22} /></Link>
            <button className="grid h-12 w-12 place-items-center rounded-2xl bg-black/35" aria-label="Share"
              onClick={async () => { const r = await shareLink(`/watch/${v._id}`, v.title); if (r === 'copied') toast.ok('Link copied'); }}><Share2 size={21} /></button>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20"><div ref={bar} className="h-full w-0 bg-white" /></div>
      <span className="sr-only">Short {index + 1}</span>
    </div>
  );
}

export default function Shorts() {
  useTitle('Shorts');
  const [sp] = useSearchParams();
  const targetId = sp.get('v');
  const p = usePlayer();
  const q = useVideoList({ isShort: true, sortBy: 'createdAt', sortType: 'desc', limit: 30 });
  const targetQ = useVideo(targetId);
  const list = useMemo(() => {
    const base = flatPages(q.data).filter((v) => v.videoFile);
    if (!targetId) return base;
    const hit = base.find((v) => v._id === targetId) || (targetQ.data?.videoFile ? targetQ.data : null);
    return hit ? [hit, ...base.filter((v) => v._id !== targetId)] : base;
  }, [q.data, targetId, targetQ.data]);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(prefs.shortsMuted);
  const box = useRef(null);

  useEffect(() => { if (p.current) p.close(); return () => p.setShortsEl(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Which short is mostly on screen?
  useEffect(() => {
    const root = box.current;
    if (!root || !list.length) return undefined;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.index)); });
    }, { root, threshold: 0.65 });
    [...root.children].forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [list.length]);

  useEffect(() => { if (active >= list.length - 3 && q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }, [active, list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback((i) => {
    const root = box.current;
    if (!root || !list.length) return;
    const next = Math.max(0, Math.min(list.length - 1, i));
    setActive(next);
    root.scrollTo({ top: next * root.clientHeight, behavior: 'smooth' });
  }, [list.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); go(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); go(active - 1); }
      else if (e.key.toLowerCase() === 'l') box.current?.querySelector('[data-active="true"] [data-like] button')?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, go]);

  const frame = 'relative h-[calc(100dvh-3.75rem-env(safe-area-inset-bottom))] bg-black md:-mb-10 md:h-[calc(100dvh-3.5rem)] md:bg-bg';

  if (q.isLoading) return <div className={`${frame} grid place-items-center text-white/70 md:text-mute`}><Spinner size={30} /></div>;
  if (q.isError) return <div className={frame}><ErrorState error={q.error} onRetry={q.refetch} title="Could not load Shorts" /></div>;
  if (!list.length) return <div className={frame}><Empty icon={Clapperboard} title="No shorts yet" text="Short videos will show up here as soon as people upload them." action={<Link to="/upload" className="btn btn-primary">Upload one</Link>} /></div>;

  return (
    <div className={frame}>
      <div ref={box} className="snap-feed no-scrollbar h-full touch-pan-y overflow-y-auto">
        {list.map((v, i) => (
          <div key={v._id} data-index={i} className="snap-item flex h-full w-full items-center justify-center">
            <ShortItem v={v} index={i} active={i === active} near={Math.abs(i - active) <= 1} muted={muted} setMuted={setMuted} register={p.setShortsEl} />
          </div>
        ))}
      </div>
      <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-3 md:flex">
        <button type="button" className="icon-btn bg-raised" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous short"><ChevronUp size={22} /></button>
        <span className="text-xs font-semibold tabular-nums text-mute">{active + 1} / {list.length}</span>
        <button type="button" className="icon-btn bg-raised" onClick={() => go(active + 1)} disabled={active >= list.length - 1} aria-label="Next short"><ChevronDown size={22} /></button>
      </div>
    </div>
  );
}
